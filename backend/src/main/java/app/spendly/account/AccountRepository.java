package app.spendly.account;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

interface AccountRepository extends JpaRepository<Account, UUID> {

    /** Always by owner too: someone else's account is simply not found. */
    Optional<Account> findByIdAndUserId(UUID id, UUID userId);

    List<Account> findByUserIdOrderByCreatedAtAsc(UUID userId);

    @Query("""
            select count(a) > 0 from Account a
            where a.userId = :userId and lower(a.name) = lower(:name) and a.archivedAt is null and a.id <> :exceptId""")
    boolean openNameTaken(UUID userId, String name, UUID exceptId);
}
