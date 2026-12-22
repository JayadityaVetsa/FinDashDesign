package dev.findash;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.scheduling.annotation.EnableScheduling;
import java.time.Clock;

@SpringBootApplication
@EnableScheduling
public class Analytics {
    public static void main(String[] args) throws Exception {
        if (args.length==2 && args[0].equals("--export")) {
            var mapper=new com.fasterxml.jackson.databind.ObjectMapper();
            var source=new SnapshotSource(mapper,0,false);
            var array=mapper.createArrayNode();
            for (var report:source.reports.values()) array.add(mapper.readTree(report));
            mapper.writerWithDefaultPrettyPrinter().writeValue(new java.io.File(args[1]),array);
            return;
        }
        SpringApplication.run(Analytics.class, args);
    }
    @Bean Clock clock() { return Clock.systemUTC(); }
}
