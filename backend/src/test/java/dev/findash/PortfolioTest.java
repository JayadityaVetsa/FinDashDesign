package dev.findash;

import java.util.List;
import java.math.BigDecimal;
import org.junit.jupiter.api.Test;
import com.fasterxml.jackson.databind.ObjectMapper;
import static org.assertj.core.api.Assertions.*;

class PortfolioTest {
    Portfolio portfolio = new Portfolio(List.of(new MarketValue(),new UnrealizedGain(),new Allocation()));
    Position held = new Position("ACME",new BigDecimal("1.5"),new BigDecimal("95"),new BigDecimal("100.01"),null);
    @Test void roundsOnlyAfterAggregation() {
        var metrics=portfolio.evaluate(List.of(held,held)).metrics();
        assertThat(metrics).containsEntry("value",new BigDecimal("300.03")).containsEntry("gain",new BigDecimal("15.03"));
    }
    @Test void incompletePortfolioDoesNotShowLoss() {
        var missing = new Position("OTHER",BigDecimal.ONE,BigDecimal.TEN,null,null);
        var valuation = portfolio.evaluate(List.of(held,missing));
        assertThat(valuation.missing()).containsExactly("OTHER");
        assertThat(valuation.metrics()).containsOnlyKeys("basis");
        assertThat(portfolio.evaluate(List.of()).metrics()).containsOnlyKeys("basis");
    }
    @Test void microsoftScenarioMatchesBrowserAndPython() throws Exception {
        var mapper = new ObjectMapper();
        var source = new SnapshotSource(mapper, 0, false);
        var sales = mapper.readTree(source.read("MSFT")).get("sales").get(2).decimalValue();
        var projected = sales.multiply(new BigDecimal("1.051").pow(5));
        var profit = projected.multiply(new BigDecimal("0.468"));
        assertThat(projected.setScale(1, java.math.RoundingMode.HALF_UP)).isEqualByComparingTo("425540.6");
        assertThat(profit.setScale(1, java.math.RoundingMode.HALF_UP)).isEqualByComparingTo("199153.0");
    }

    @Test void sourceMatchesReport() throws Exception {
        var mapper=new ObjectMapper();
        var source=new SnapshotSource(mapper,0,false);
        assertThat(source.reports).hasSizeGreaterThan(2000);
        assertThat(mapper.readTree(source.read("ANET")).get("cik").asText()).isEqualTo("1596532");
        assertThat(mapper.readTree(source.read("ORCL")).get("cik").asText()).isEqualTo("1341439");
        var apple=mapper.readTree(source.read("AAPL"));
        assertThat(apple.get("growthPct").asDouble()).isEqualTo(SnapshotSource.growth(apple.get("sales")));
    }
}
