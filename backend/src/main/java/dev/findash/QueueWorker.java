package dev.findash;

import java.net.URI;
import java.time.Duration;
import java.util.UUID;
import io.micrometer.core.instrument.MeterRegistry;
import org.slf4j.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import software.amazon.awssdk.auth.credentials.*;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.sqs.SqsClient;
import software.amazon.awssdk.services.sqs.model.MessageSystemAttributeName;

@Configuration
class QueueConfig {
    @Bean
    SqsClient sqs(@Value("${app.queue}") String url) {
        var builder=SqsClient.builder().region(Region.of(System.getenv().getOrDefault("AWS_REGION","us-east-1")))
            .overrideConfiguration(o->o.apiCallTimeout(Duration.ofSeconds(6)));
        URI uri=URI.create(url);
        if ("http".equals(uri.getScheme())) builder.endpointOverride(uri.resolve("/"))
            .credentialsProvider(StaticCredentialsProvider.create(AwsBasicCredentials.create("local","local")));
        return builder.build();
    }
}

@Component
class QueueWorker {
    private final Logger log=LoggerFactory.getLogger(QueueWorker.class);
    private final SqsClient sqs;
    private final Jobs jobs;
    private final JdbcTemplate db;
    private final Events events;
    private final String url;
    private final MeterRegistry metrics;
    private final RunTrace trace;
    private final java.util.concurrent.atomic.AtomicInteger failedRuns;
    QueueWorker(SqsClient sqs, Jobs jobs, JdbcTemplate db, Events events, MeterRegistry metrics,
                RunTrace trace, @Value("${app.queue}") String url) {
        this.sqs=sqs; this.jobs=jobs; this.db=db; this.events=events; this.url=url;
        this.metrics=metrics; this.trace=trace;
        this.failedRuns=metrics.gauge("analysis.failed.runs", new java.util.concurrent.atomic.AtomicInteger());
    }

    @Scheduled(fixedDelay=10000)
    void countFailures() {
        failedRuns.set(db.queryForObject("SELECT count(*) FROM analysis_run WHERE failed",Integer.class));
    }

    @Scheduled(fixedDelay=500)
    void dispatch() {
        var batch=db.queryForList("""
            UPDATE analysis_outbox SET attempts=attempts+1,
              available_at=now()+make_interval(secs=>least(60,power(2,least(6,attempts))))
            WHERE run_id IN (SELECT run_id FROM analysis_outbox WHERE available_at<=now()
              ORDER BY available_at LIMIT 10 FOR UPDATE SKIP LOCKED) RETURNING run_id
            """,UUID.class);
        for (var id:batch) try {
            sqs.sendMessage(m->m.queueUrl(url).messageBody(id.toString()));
            db.update("DELETE FROM analysis_outbox WHERE run_id=?",id);
            log.info("Dispatched run {}",id);
        } catch(RuntimeException ex) {
            metrics.counter("outbox.errors").increment();
            log.warn("Dispatch retry scheduled for {}",id);
        }
    }
    @Scheduled(fixedDelay=500)
    void receive() {
        try {
            var batch=sqs.receiveMessage(r->r.queueUrl(url).waitTimeSeconds(1).maxNumberOfMessages(10)
                .messageSystemAttributeNames(MessageSystemAttributeName.APPROXIMATE_RECEIVE_COUNT));
            for(var message:batch.messages()) {
                UUID id;
                try { id=UUID.fromString(message.body()); }
                catch (IllegalArgumentException invalid) {
                    metrics.counter("analysis.errors").increment();
                    continue;
                }
                try {
                    String owner=trace.calculate(id, () -> jobs.complete(id));
                    if(owner!=null) {
                        metrics.counter("analysis.completed").increment();
                        events.send(owner,id);
                        log.info("Completed run {}",id);
                    }
                    sqs.deleteMessage(r->r.queueUrl(url).receiptHandle(message.receiptHandle()));
                } catch(Exception ex) {
                    int count=Integer.parseInt(message.attributesAsStrings().getOrDefault("ApproximateReceiveCount","1"));
                    if(count>=4) db.update("UPDATE analysis_run SET failed=true WHERE id=? AND result IS NULL",id);
                    metrics.counter("analysis.errors").increment();
                    log.warn("Run {} delivery {} failed",id,count);
                }
            }
        } catch(RuntimeException ex) {
            metrics.counter("queue.errors").increment();
            log.warn("Queue unavailable: {}",ex.getClass().getSimpleName());
        }
    }
}
