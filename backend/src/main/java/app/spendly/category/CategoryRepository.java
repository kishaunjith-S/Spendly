package app.spendly.category;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

interface CategoryRepository extends JpaRepository<Category, UUID> {

    /** Always by owner too: someone else's category is simply not found. */
    Optional<Category> findByIdAndUserId(UUID id, UUID userId);

    List<Category> findByUserIdOrderByKindAscPositionAsc(UUID userId);

    /** Another open category of this kind already has this name, ignoring case. */
    @Query("""
            select count(c) > 0 from Category c
            where c.userId = :userId and c.kind = :kind and lower(c.name) = lower(:name) and c.archivedAt is null
              and c.id <> :exceptId""")
    boolean openNameTaken(UUID userId, String kind, String name, UUID exceptId);

    @Query("select coalesce(max(c.position), -1) from Category c where c.userId = :userId and c.kind = :kind")
    int lastPosition(UUID userId, String kind);
}
