package app.spendly.transaction;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.UUID;

import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Slice;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

interface TransactionRepository extends JpaRepository<Transaction, UUID> {

    /** Newest first; the ID breaks ties so paging never repeats or skips a row. */
    Slice<Transaction> findByUserIdAndDeletedAtIsNullOrderByLocalDateDescOccurredAtDescIdDesc(UUID userId,
            Pageable page);

    /** [date, type, sum] for income and expenses on these dates. Transfers are never spending. */
    @Query("""
            select t.localDate, t.type, sum(t.amount) from Transaction t
            where t.userId = :userId and t.deletedAt is null and t.type <> 'transfer' and t.localDate in :dates
            group by t.localDate, t.type""")
    List<Object[]> totalsOn(UUID userId, Collection<LocalDate> dates);

    /** [category ID, count] of transactions from this date onwards. */
    @Query("""
            select t.categoryId, count(t) from Transaction t
            where t.userId = :userId and t.deletedAt is null and t.categoryId is not null and t.localDate >= :from
            group by t.categoryId""")
    List<Object[]> usesSince(UUID userId, LocalDate from);
}
