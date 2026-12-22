package dev.findash;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.stereotype.Component;
import org.springframework.stereotype.Service;
import java.math.BigDecimal;
import java.util.*;
import static java.math.RoundingMode.HALF_UP;
import static java.math.BigDecimal.ZERO;

record Position(@NotBlank @Pattern(regexp="[A-Z0-9.-]{1,20}") String ticker,
                @NotNull @Positive @Digits(integer=12,fraction=8) BigDecimal quantity,
                @NotNull @PositiveOrZero @Digits(integer=12,fraction=8) BigDecimal cost,
                @Positive @Digits(integer=12,fraction=8) BigDecimal price,
                @Positive @Digits(integer=12,fraction=8) BigDecimal alertAbove) {
    BigDecimal basis() { return cost.multiply(quantity); }
    BigDecimal value() { return price.multiply(quantity); }
}
record RunInput(@NotBlank @Size(max=100) String snapshot, @Positive long revision,
                @NotEmpty @Size(max=500) List<@Valid @NotNull Position> positions) {}
record Valuation(List<String> missing, Map<String,Object> metrics) {}

interface Calculation {
    String name();
    Object apply(List<Position> priced, BigDecimal total);
}
@Component
class MarketValue implements Calculation {
    public String name() { return "value"; }
    public Object apply(List<Position> priced, BigDecimal total) { return total.setScale(2,HALF_UP); }
}
@Component
class UnrealizedGain implements Calculation {
    public String name() { return "gain"; }
    public Object apply(List<Position> priced, BigDecimal total) {
        return total.subtract(priced.stream().map(Position::basis).reduce(ZERO, BigDecimal::add)).setScale(2, HALF_UP);
    }
}
@Component
class Allocation implements Calculation {
    public String name() { return "weights"; }
    public Object apply(List<Position> priced, BigDecimal total) {
        Map<String,BigDecimal> values = new TreeMap<>();
        for (var p : priced) values.merge(p.ticker(),p.value(),BigDecimal::add);
        values.replaceAll((ticker,value) -> value.divide(total,6,HALF_UP));
        return values;
    }
}
@Service
class Portfolio {
    private final List<Calculation> strategies;
    Portfolio(List<Calculation> strategies) { this.strategies = List.copyOf(strategies); }

    Valuation evaluate(List<Position> positions) {
        var missing = positions.stream().filter(p -> p.price()==null).map(Position::ticker).distinct().toList();
        Map<String,Object> result = new TreeMap<>();
        var basis = positions.stream().map(Position::basis).reduce(ZERO,BigDecimal::add);
        result.put("basis",basis.setScale(2,HALF_UP));
        if (missing.isEmpty() && !positions.isEmpty()) {
            var total = positions.stream().map(Position::value).reduce(ZERO, BigDecimal::add);
            strategies.forEach(strategy -> result.put(strategy.name(),strategy.apply(positions,total)));
        }
        return new Valuation(missing,result);
    }
}
