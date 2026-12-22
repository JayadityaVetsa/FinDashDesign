package dev.findash;

import com.fasterxml.jackson.databind.*;
import org.springframework.http.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import java.util.*;

@Service
class Jobs {
    private final JdbcTemplate db;
    private final Portfolio portfolio;
    private final ObjectMapper mapper;
    private final RunTrace trace;
    Jobs(JdbcTemplate db, Portfolio portfolio, ObjectMapper mapper, RunTrace trace) {
        this.trace = trace;
        this.db=db; this.portfolio=portfolio; this.mapper=mapper;
    }
    @Transactional
    public UUID submit(String owner,String key,RunInput input) throws Exception {
        if (key.isBlank() || key.length()>150) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        UUID id=UUID.randomUUID();
        String body=mapper.writeValueAsString(input);
        int rows=db.update("INSERT INTO analysis_run(id,owner_id,request_key,input,trace_parent) VALUES (?,?,?,?::jsonb,?) ON CONFLICT DO NOTHING",id,owner,key,body,trace.capture());
        if (rows==1) {
            db.update("INSERT INTO analysis_outbox(run_id) VALUES (?)",id);
            return id;
        }
        return db.queryForList("SELECT id FROM analysis_run WHERE owner_id=? AND request_key=? AND input=?::jsonb",
            UUID.class,owner,key,body).stream().findFirst().orElseThrow(() -> new ResponseStatusException(HttpStatus.CONFLICT));
    }

    Map<String,Object> status(String owner,UUID id) throws Exception {
        var rows=db.queryForList("SELECT input->>'revision' AS revision,result::text AS result,failed FROM analysis_run WHERE id=? AND owner_id=?",id,owner);
        if (rows.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        var row=rows.getFirst();
        if (row.get("result")==null) return Map.of("status",Boolean.TRUE.equals(row.get("failed"))?"failed":"pending");
        return Map.of("status","complete","revision",row.get("revision"),
            "result",mapper.readTree((String)row.get("result")),
            "alerts",db.queryForList("SELECT ticker FROM price_alert WHERE run_id=?",String.class,id));
    }

    // Lock before evaluation. Delivery can be repeated after commit and before acknowledgement.
    @Transactional
    public String complete(UUID id) throws Exception {
        var rows=db.queryForList("SELECT owner_id,input::text AS body FROM analysis_run WHERE id=? AND result IS NULL FOR UPDATE",id);
        if (rows.isEmpty()) return null;
        var row=rows.getFirst();
        String owner=(String)row.get("owner_id");
        RunInput input=mapper.readValue((String)row.get("body"), RunInput.class);
        String json=mapper.writeValueAsString(portfolio.evaluate(input.positions()));
        db.update("UPDATE analysis_run SET result=?::jsonb,completed_at=now(),failed=false WHERE id=?",json,id);
        for (Position p:input.positions().stream().sorted(Comparator.comparing(Position::ticker)).toList()) {
            if (p.price()==null || p.alertAbove()==null) continue;
            db.update("INSERT INTO price_state VALUES (?,?,?,?) ON CONFLICT DO NOTHING",owner,p.ticker(),p.price(),input.revision());
            var old=db.queryForMap("SELECT price,revision FROM price_state WHERE owner_id=? AND ticker=? FOR UPDATE",owner,p.ticker());
            if ((long)old.get("revision")>=input.revision()) continue;
            if (((java.math.BigDecimal)old.get("price")).compareTo(p.alertAbove())<=0 && p.price().compareTo(p.alertAbove())>0)
                db.update("INSERT INTO price_alert VALUES (?,?) ON CONFLICT DO NOTHING",id,p.ticker());
            db.update("UPDATE price_state SET price=?, revision=? WHERE owner_id=? AND ticker=?",p.price(),input.revision(),owner,p.ticker());
        }
        return owner;
    }
}
