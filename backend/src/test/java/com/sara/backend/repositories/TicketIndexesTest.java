package com.sara.backend.repositories;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@DisplayName("Indexes of the tickets table")
class TicketIndexesTest {

    private static final Map<String, String> EXPECTED_COLUMNS_BY_INDEX_NAME = Map.of(
            "idx_tickets_student_date", "(student_id, ticket_date)",
            "idx_tickets_status_called_at", "(status, called_at)",
            "idx_tickets_date_status", "(ticket_date, status)",
            "idx_tickets_service_finished_at", "(service_type_id, finished_at)");

    @Autowired
    private JdbcTemplate jdbcTemplate;

    private Map<String, String> findTicketIndexDefinitionsByName() {
        return jdbcTemplate.queryForList(
                        "select indexname, indexdef from pg_indexes"
                                + " where schemaname = current_schema() and tablename = 'tickets'")
                .stream()
                .collect(Collectors.toMap(
                        row -> (String) row.get("indexname"), row -> (String) row.get("indexdef")));
    }

    @Test
    @DisplayName("The tickets table has every declared index")
    void ticketsTable_afterStartup_hasTheDeclaredIndexes() {
        List<String> missingIndexNames = EXPECTED_COLUMNS_BY_INDEX_NAME.keySet().stream()
                .filter(indexName -> !findTicketIndexDefinitionsByName().containsKey(indexName))
                .sorted()
                .toList();

        assertEquals(List.of(), missingIndexNames);
    }

    @Test
    @DisplayName("Every declared index has its columns in the declared order")
    void ticketsTable_indexColumns_matchTheDeclaredOrder() {
        Map<String, String> definitionsByName = findTicketIndexDefinitionsByName();

        EXPECTED_COLUMNS_BY_INDEX_NAME.forEach((indexName, expectedColumns) -> assertTrue(
                definitionsByName.getOrDefault(indexName, "").endsWith(expectedColumns),
                indexName + " should end with " + expectedColumns + " but is: " + definitionsByName.get(indexName)));
    }
}
