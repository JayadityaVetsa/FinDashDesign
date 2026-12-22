package dev.findash;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import io.micrometer.core.instrument.MeterRegistry;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ClassPathResource;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.*;
import org.springframework.stereotype.Component;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import java.io.IOException;
import java.time.*;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.*;

interface FilingSource {
    String read(String ticker) throws IOException, InterruptedException;
}
@Component
class SnapshotSource implements FilingSource {
    final Map<String,String> reports = new TreeMap<>();
    final int delay;
    final boolean offline;
    SnapshotSource(ObjectMapper mapper, @Value("${source.delay:0}") int delay,
                   @Value("${source.offline:false}") boolean offline) throws IOException {
        this.delay = delay;
        this.offline = offline;
        try (var stream = new ClassPathResource("filings.json").getInputStream()) {
            for (var node : mapper.readTree(stream)) {
                var sales = node.path("sales");
                if (sales.size()!=3 || !node.path("unit").asText().equals("USD millions") ||
                    !node.path("source").asText().startsWith("https://www.sec.gov/Archives/edgar/data/") ||
                    sales.get(1).asLong()<=0 || sales.get(2).asLong()<=0)
                    throw new IOException("Invalid annual facts");
                var report = (ObjectNode)node;
                report.put("growthPct", growth(sales));
                if (reports.put(node.get("ticker").asText(),mapper.writeValueAsString(report)) != null)
                    throw new IOException("Duplicate ticker");
            }
        }
        // The web app and this service read the same generated annual snapshot.
        // Four-field entries are watch-only and have no forecastable revenue.
        try (var stream = new ClassPathResource("catalog.json").getInputStream()) {
            var catalog = mapper.readTree(stream);
            for (var row : catalog.path("entries")) {
                if (row.size()==4) continue;
                if (row.size()!=12) throw new IOException("Invalid annual entry");
                String ticker=row.get(0).asText(), cik=row.get(2).asText();
                String accession=row.get(6).asText(), compact=accession.replace("-","");
                var existing=reports.containsKey(ticker) ? mapper.readTree(reports.get(ticker)) : null;
                var report=mapper.createObjectNode();
                report.put("ticker",ticker);
                report.put("name",existing==null?row.get(1).asText():existing.get("name").asText());
                report.put("sector",existing==null?row.get(3).asText():existing.get("sector").asText());
                report.put("year",row.get(4).asInt());
                report.put("end",row.get(5).asText());
                report.put("cik",cik);
                report.put("accession",compact);
                report.put("source","https://www.sec.gov/Archives/edgar/data/"+cik+"/"+compact+"/"+accession+"-index.htm");
                report.set("income",row.get(8));
                report.put("unit","USD millions");
                report.set("line",catalog.get("tags").get(row.get(7).asInt()));
                var sales=report.putArray("sales");
                for (int i=9;i<=11;i++) {
                    if (!row.get(i).isNumber() || row.get(i).asDouble()<=0)
                        throw new IOException("Invalid annual sales");
                    sales.add(row.get(i));
                }
                report.put("growthPct",growth(sales));
                reports.put(ticker,mapper.writeValueAsString(report));
            }
        }
    }
    static double growth(JsonNode sales) {
        return Math.round(10000.0 * (sales.get(2).asDouble()/sales.get(1).asDouble()-1))/100.0;
    }
    public String read(String ticker) throws IOException, InterruptedException {
        if (!reports.containsKey(ticker)) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        if (delay>0) Thread.sleep(delay);
        if (offline) throw new IOException("Source unavailable");
        return reports.get(ticker);
    }
}
interface FilingCache {
    String get(String key);
    void put(String key,String value,Duration ttl);
}

@Component
record RedisFilings(StringRedisTemplate redis) implements FilingCache {
    public String get(String key) { return redis.opsForValue().get(key); }
    public void put(String key,String value,Duration ttl) { redis.opsForValue().set(key,value,ttl); }
}

@RestController
@RequestMapping("/v1")
class Filings {
    private final FilingSource source;
    private final FilingCache cache;
    private final MeterRegistry metrics;
    private final Clock clock;
    private final boolean enabled;
    private final ConcurrentMap<String, CompletableFuture<ResponseEntity<String>>> inFlight=new ConcurrentHashMap<>();
    private final AtomicInteger failures = new AtomicInteger();
    private final AtomicLong paused = new AtomicLong();
    Filings(FilingSource source, FilingCache cache, MeterRegistry metrics, Clock clock,
            @Value("${cache.enabled:true}") boolean enabled) {
        this.source=source; this.cache=cache; this.metrics=metrics; this.clock=clock; this.enabled=enabled;
    }
    private String cached(String key) {
        try { return cache.get(key); }
        catch (RuntimeException unavailable) { metrics.counter("filing.cache.errors").increment(); return null; }
    }
    private ResponseEntity<String> result(String state,String body) {
        metrics.counter("filing.responses","state",state).increment();
        return ResponseEntity.ok().header("X-Cache",state).contentType(MediaType.APPLICATION_JSON).body(body);
    }
    @GetMapping("/filings/{ticker:[A-Z0-9][A-Z0-9.-]{0,19}}")
    ResponseEntity<String> report(@PathVariable String ticker) throws InterruptedException {
        String key="findash:annual:v2:"+ticker;
        String hit=enabled ? cached(key) : null;
        if (hit!=null) return result("hit",hit);
        if (!enabled) return fetchSource(ticker,key);
        var pending=new CompletableFuture<ResponseEntity<String>>();
        var leader=inFlight.putIfAbsent(key,pending);
        if (leader!=null) {
            metrics.counter("filing.joined").increment();
            try {
                var shared=leader.get(5,TimeUnit.SECONDS);
                return result("stale".equals(shared.getHeaders().getFirst("X-Cache"))?"stale":"shared",shared.getBody());
            } catch(ExecutionException ex) {
                if(ex.getCause() instanceof RuntimeException cause) throw cause;
                throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE);
            } catch(TimeoutException timeout) {
                throw new ResponseStatusException(HttpStatus.GATEWAY_TIMEOUT);
            }
        }
        try {
            // A different leader may have written the cache after this request's first GET.
            String latest=cached(key);
            var response=latest==null ? fetchSource(ticker,key) : result("hit",latest);
            pending.complete(response);
            return response;
        } catch (InterruptedException | RuntimeException ex) {
            pending.completeExceptionally(ex);
            throw ex;
        } finally { inFlight.remove(key,pending); }
    }

    private ResponseEntity<String> fetchSource(String ticker,String key) throws InterruptedException {
        if (clock.millis()>=paused.get()) {
            for (int attempt=0;attempt<3;attempt++) {
                metrics.counter("filing.source.requests").increment();
                try {
                    var data=source.read(ticker);
                    failures.set(0);
                    if (enabled) try {
                        cache.put(key,data,Duration.ofMinutes(5));
                        cache.put(key+":last",data,Duration.ofHours(24));
                    } catch (RuntimeException unavailable) { metrics.counter("filing.cache.errors").increment(); }
                    return result(enabled ? "miss":"disabled",data);
                } catch(IOException ex) {
                    if (failures.incrementAndGet()>=5) { paused.set(clock.millis()+30000); break; }
                    if (attempt<2) Thread.sleep((50L<<attempt)+ThreadLocalRandom.current().nextInt(25));
                }
            }
        }
        var fallback=enabled ? cached(key+":last") : null;
        if (fallback!=null) return result("stale",fallback);
        throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,"Filing temporarily unavailable");
    }
}
