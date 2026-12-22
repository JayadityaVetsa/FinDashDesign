package dev.findash;

import jakarta.validation.Valid;
import org.springframework.stereotype.Component;
import org.springframework.context.annotation.Configuration;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.socket.*;
import org.springframework.web.socket.handler.TextWebSocketHandler;
import org.springframework.web.socket.config.annotation.*;
import java.time.Clock;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.security.MessageDigest;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import static java.nio.charset.StandardCharsets.UTF_8;

@Component
class PrincipalCheck {
    private final byte[] key;
    private final Clock clock;
    PrincipalCheck(@Value("${app.secret}") String secret,Clock clock) {
        if(secret.length()<32) throw new IllegalArgumentException("Set ANALYSIS_SECRET (at least 32 characters)");
        this.key=secret.getBytes(UTF_8); this.clock=clock;
    }
    String verify(String token,String scope) {
        try {
            String[] parts=token.split("[.]");
            long expiry=Long.parseLong(parts[1]);
            var mac=Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(key,"HmacSHA256"));
            byte[] expected=mac.doFinal((parts[0]+"."+parts[1]+"."+scope).getBytes(UTF_8));
            if(parts.length==3 && expiry>clock.millis() && expiry<=clock.millis()+90000 &&
               MessageDigest.isEqual(expected,HexFormat.of().parseHex(parts[2]))) return UUID.fromString(parts[0]).toString();
        } catch(Exception ignored) { }
        throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
    }
}
@RestController
@RequestMapping("/v1/runs")
class RunApi {
    private final Jobs jobs;
    private final PrincipalCheck auth;
    RunApi(Jobs jobs, PrincipalCheck auth) { this.jobs=jobs; this.auth=auth; }
    @PostMapping @ResponseStatus(HttpStatus.ACCEPTED)
    Map<String,UUID> submit(@RequestHeader("Authorization") String token,@RequestHeader("Idempotency-Key") String key,
                            @Valid @RequestBody RunInput input) throws Exception {
        return Map.of("id",jobs.submit(auth.verify(token,"runs"),key,input));
    }
    @GetMapping("/{id}")
    Map<String,Object> get(@RequestHeader("Authorization") String token,@PathVariable UUID id) throws Exception {
        return jobs.status(auth.verify(token,"runs"),id);
    }
}
@Component
class Events extends TextWebSocketHandler {
    private final PrincipalCheck auth;
    private final Map<WebSocketSession,String> clients=new ConcurrentHashMap<>();
    Events(PrincipalCheck auth){ this.auth=auth; }
    @Override protected void handleTextMessage(WebSocketSession session,TextMessage message) throws Exception {
        try {
            auth.verify(message.getPayload(),"events");
            clients.put(session,message.getPayload());
            session.sendMessage(new TextMessage("ready"));
        } catch(ResponseStatusException invalid) { session.close(CloseStatus.POLICY_VIOLATION); }
    }
    @Override public void afterConnectionClosed(WebSocketSession session,CloseStatus status){ clients.remove(session); }
    void send(String owner,UUID id) {
        clients.forEach((session,token)->{
            try {
                if(auth.verify(token,"events").equals(owner)) session.sendMessage(new TextMessage(id.toString()));
            } catch(Exception failed){ clients.remove(session); }
        });
    }
}
@Configuration
@EnableWebSocket
class SocketConfig implements WebSocketConfigurer {
    private final Events events;
    private final String origin;
    SocketConfig(Events events,@Value("${app.origin}") String origin) {this.events=events;this.origin=origin;}
    public void registerWebSocketHandlers(WebSocketHandlerRegistry registry) {
        registry.addHandler(events,"/v1/events").setAllowedOrigins(origin);
    }
}
