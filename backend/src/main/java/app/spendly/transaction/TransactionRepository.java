package app.spendly.transaction;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

interface TransactionRepository extends JpaRepository<Transaction, UUID> {

    /** [category ID, count] of transactions from this date onwards. */
    @Query("""
            select t.categoryId, count(t) from Transaction t
            where t.userId = :userId and t.deletedAt is null and t.categoryId is not null and t.localDate >= :from
            group by t.categoryId""")
    List<Object[]> usesSince(UUID userId, LocalDate from);
}
