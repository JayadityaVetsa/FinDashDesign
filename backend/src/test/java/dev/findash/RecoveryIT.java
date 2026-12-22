package dev.findash;

import com.fasterxml.jackson.databind.ObjectMapper;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.tracing.Tracer;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import software.amazon.awssdk.services.sqs.SqsClient;
import software.amazon.awssdk.services.sqs.model.Message;
import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

// Explicit opt-in, fixed loopback endpoints, separate from the regular stack.
@EnabledIfEnvironmentVariable(named="FINDASH_RECOVERY_TEST", matches="true")
@org.springframework.boot.test.autoconfigure.actuate.observability.AutoConfigureObservability
@SpringBootTest(webEnvironment=SpringBootTest.WebEnvironment.RANDOM_PORT, properties={
    "spring.datasource.url=jdbc:postgresql://127.0.0.1:55435/postgres",
    "app.queue=http://127.0.0.1:9334/000000000000/analysis",
    "app.secret=disposable-recovery-fixture-only-0000000",
    "management.tracing.enabled=true",
    "management.zipkin.tracing.endpoint=http://127.0.0.1:19411/api/v2/spans"
})
class RecoveryIT {
    @Autowired JdbcTemplate db;
    @Autowired Jobs jobs;
    @Autowired RunTrace trace;
    @Autowired Tracer tracer;
    @Autowired MeterRegistry metrics;
    @Autowired SqsClient sqs;
    @Autowired ObjectMapper mapper;
    static final String BASE = "http://127.0.0.1:9334/000000000000/";

    @Test void quarantineRepairAndReplayTwice() throws Exception {
        String owner=UUID.randomUUID().toString();
        UUID id=UUID.randomUUID();
        var span=tracer.nextSpan().name("fixture.submit").start();
        try (var ignored=tracer.withSpan(span)) {
            var parent=trace.capture();
            assertThat(parent).contains(span.context().traceId());
            // Simulate a persisted payload from an incompatible schema.
            db.update("INSERT INTO price_state VALUES (?, 'AAPL', 100, 1)",owner);
            db.update("""
                INSERT INTO analysis_run(id,owner_id,request_key,input,trace_parent)
                VALUES (?,?,?, '{}'::jsonb,?)
                """,id,owner,id.toString(),parent);
            db.update("INSERT INTO analysis_outbox(run_id) VALUES (?)",id);
            System.out.printf("Recovery run %s, trace %s%n",id,span.context().traceId());
        } finally { span.end(); }

        await().atMost(95,TimeUnit.SECONDS).until(() -> "failed".equals(jobs.status(owner,id).get("status")));
        await().atMost(15,TimeUnit.SECONDS).until(() -> metrics.get("analysis.failed.runs").gauge().value()>0);
        assertThat(metrics.get("analysis.errors").counter().count()).isGreaterThanOrEqualTo(4);
        System.out.println("Failed-run alert condition active");
        Message dead=null;
        for(int i=0;i<25 && dead==null;i++) {
            var messages=sqs.receiveMessage(r->r.queueUrl(BASE+"failed").waitTimeSeconds(1)).messages();
            dead=messages.stream().filter(m->id.toString().equals(m.body())).findFirst().orElse(null);
        }
        assertThat(dead).isNotNull();
        String receipt=dead.receiptHandle();
        var fixed=new RunInput("repaired",2,List.of(new Position("AAPL",BigDecimal.ONE,
            BigDecimal.TEN,BigDecimal.valueOf(200),BigDecimal.valueOf(150))));
        db.update("UPDATE analysis_run SET input=?::jsonb WHERE id=? AND failed",mapper.writeValueAsString(fixed),id);
        for (int repeat=0; repeat<2; repeat++)
            sqs.sendMessage(s->s.queueUrl(BASE+"analysis").messageBody(id.toString()));
        await().atMost(20,TimeUnit.SECONDS).until(() -> "complete".equals(jobs.status(owner,id).get("status")));
        sqs.deleteMessage(r->r.queueUrl(BASE+"failed").receiptHandle(receipt));
        await().atMost(20,TimeUnit.SECONDS).until(() -> metrics.get("analysis.failed.runs").gauge().value()==0);
        assertThat(jobs.complete(id)).isNull();
        assertThat(jobs.status(owner,id).get("alerts")).isEqualTo(List.of("AAPL"));
        assertThat(metrics.get("analysis.completed").counter().count()).isEqualTo(1);
        System.out.println("Replayed twice, one completion, one crossing, alert condition cleared");
    }
}
