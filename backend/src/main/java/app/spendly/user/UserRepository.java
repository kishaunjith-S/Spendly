package app.spendly.user;

import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

interface UserRepository extends JpaRepository<User, UUID> {

    /** Email is citext in the database, so this ignores capitals. */
    Optional<User> findByEmail(String email);

    boolean existsByEmail(String email);
}
