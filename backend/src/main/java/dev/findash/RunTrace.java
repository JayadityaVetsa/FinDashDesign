package dev.findash;

import io.micrometer.tracing.Tracer;
import io.micrometer.tracing.propagation.Propagator;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.atomic.AtomicReference;

/** Persist only the W3C parent, never headers containing credentials or baggage. */
@Component
class RunTrace {
    private static final Logger log = LoggerFactory.getLogger(RunTrace.class);
    private final Tracer tracer;
    private final Propagator propagation;
    private final JdbcTemplate db;

    RunTrace(ObjectProvider<Tracer> tracer, ObjectProvider<Propagator> propagation, JdbcTemplate db) {
        this.tracer = tracer.getIfAvailable(() -> Tracer.NOOP);
        this.propagation = propagation.getIfAvailable(() -> Propagator.NOOP);
        this.db = db;
    }

    String capture() {
        var parent = new AtomicReference<String>();
        var span = tracer.currentSpan();
        if (span != null) propagation.inject(span.context(), parent, (ref, name, value) -> {
            if ("traceparent".equalsIgnoreCase(name)) ref.set(value);
        });
        return parent.get();
    }

    String calculate(UUID id, Callable<String> task) throws Exception {
        var parents = db.queryForList("SELECT trace_parent FROM analysis_run WHERE id=?", String.class, id);
        if (parents.isEmpty() || parents.getFirst() == null) return task.call();
        var span = propagation.extract(parents.getFirst(),
                (value, key) -> "traceparent".equalsIgnoreCase(key) ? value : null)
            .name("portfolio.calculate").start();
        try (var ignored = tracer.withSpan(span)) {
            try {
                String owner = task.call();
                log.info("Calculated run {}", id);
                return owner;
            } catch (Exception failure) {
                // Keep exception text (which can contain model data) out of exported spans.
                span.tag("error", failure.getClass().getSimpleName());
                log.warn("Calculation failed for run {}", id);
                throw failure;
            }
        } finally {
            span.end();
        }
    }
}
