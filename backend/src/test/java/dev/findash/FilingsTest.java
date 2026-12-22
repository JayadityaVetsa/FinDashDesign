package dev.findash;


import static org.assertj.core.api.Assertions.*;

import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import org.junit.jupiter.api.Test;
import java.time.Duration;
import org.springframework.web.server.ResponseStatusException;
import java.io.IOException;
import java.time.Clock;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;

class FilingsTest {
    static class TestCache implements FilingCache {
        public String get(String key) { return key.endsWith(":AAPL:last") ? "old" : null; }
        public void put(String key,String value, Duration ttl) {}
    }
    @Test void concurrentReadersShareTheSource() throws Exception {
        var cache=new TestCache();
        var requests=new AtomicInteger();
        var release=new CountDownLatch(1);
        var meter=new SimpleMeterRegistry();
        Filings api=new Filings(ticker->{
            requests.incrementAndGet();
            if(!release.await(15,TimeUnit.SECONDS)) throw new AssertionError("No release");
            return "{}";
        },cache,meter,Clock.systemUTC(),true);
        try (var pool=Executors.newFixedThreadPool(8)) {
            var tasks=new java.util.ArrayList<Future<String>>();
            for(int i=0;i<8;i++)tasks.add(pool.submit(()->api.report("AAPL").getBody()));
            try {
                long limit=System.nanoTime()+TimeUnit.SECONDS.toNanos(4);
                while(meter.counter("filing.joined").count()<7 && System.nanoTime()<limit) Thread.sleep(5);
                assertThat(meter.counter("filing.joined").count()).isEqualTo(7);
            }
            finally { release.countDown(); }
            for(var future:tasks) assertThat(future.get()).isEqualTo("{}");
            assertThat(requests.get()).isEqualTo(1);
        }
    }
    @Test void circuitServesStaleDataAndStopsCallingUnavailableProvider() throws Exception {
        var cache=new TestCache();

        var calls = new AtomicInteger();
        var api=new Filings(ticker->{calls.incrementAndGet(); throw new IOException();},
            cache,new SimpleMeterRegistry(),Clock.systemUTC(),true);
        for(int i=0;i<3;i++)assertThat(api.report("AAPL").getHeaders().getFirst("X-Cache")).isEqualTo("stale");
        assertThat(calls.get()).isEqualTo(5);
        assertThatThrownBy(()->api.report("MSFT")).isInstanceOf(ResponseStatusException.class);
    }
}
