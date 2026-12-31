package app.spendly.account;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

interface EntryRepository extends JpaRepository<AccountEntry, UUID> {

    /** One account's entries from its opening date onwards (money rule 3). */
    @Query("select coalesce(sum(e.amount), 0) from AccountEntry e where e.accountId = :accountId and e.localDate >= :from")
    BigDecimal sumFrom(UUID accountId, LocalDate from);

    /** The same sum for every account a person has, in one query: [account ID, sum]. */
    @Query("""
            select e.accountId, sum(e.amount) from AccountEntry e, Account a
            where a.id = e.accountId and a.userId = :userId and e.localDate >= a.openingDate
            group by e.accountId""")
    List<Object[]> sumsFor(UUID userId);

    List<AccountEntry> findByTransactionId(UUID transactionId);

    List<AccountEntry> findByTransactionIdIn(java.util.Collection<UUID> transactionIds);

    @Modifying
    @Query("delete from AccountEntry e where e.transactionId = :transactionId")
    void deleteByTransaction(UUID transactionId);
}
