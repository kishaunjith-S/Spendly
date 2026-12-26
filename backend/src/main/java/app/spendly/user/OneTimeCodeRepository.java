package app.spendly.user;

import java.util.List;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

interface OneTimeCodeRepository extends JpaRepository<OneTimeCode, UUID> {

    List<OneTimeCode> findByUserIdAndPurposeAndUsedAtIsNullOrderByCreatedAtDesc(UUID userId, OneTimeCode.Purpose purpose);

    @Modifying
    @Query("delete from OneTimeCode c where c.userId = :userId and c.purpose = :purpose")
    void deleteAllFor(UUID userId, OneTimeCode.Purpose purpose);
}
