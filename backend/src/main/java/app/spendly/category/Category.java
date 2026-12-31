package app.spendly.category;

import java.time.Instant;
import java.util.UUID;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;

/** Something money is spent on or earned from. Each person has their own. */
@Entity
@Table(name = "categories")
public class Category {

    @Id
    private UUID id;
    private UUID userId;
    private String kind;
    private String name;
    private String icon;
    private String colour;
    private int position;
    private boolean fallback;
    private Instant archivedAt;
    @Version
    private long version;
    private Instant createdAt;
    private Instant updatedAt;

    protected Category() {} // for JPA

    /** One the person made themselves: never a fallback. */
    Category(UUID userId, String kind, String name, String icon, String colour, int position, Instant now) {
        this.id = UUID.randomUUID();
        this.userId = userId;
        this.kind = kind;
        this.position = position;
        this.createdAt = now;
        change(name, icon, colour, now);
    }

    /** Kind never changes: past transactions depend on it. */
    void change(String name, String icon, String colour, Instant now) {
        this.name = name;
        this.icon = icon;
        this.colour = colour;
        this.updatedAt = now;
    }

    void archive(Instant now) {
        this.archivedAt = now;
        this.updatedAt = now;
    }

    void restore(Instant now) {
        this.archivedAt = null;
        this.updatedAt = now;
    }

    public UUID getId() { return id; }
    UUID getUserId() { return userId; }
    public String getKind() { return kind; }
    String getName() { return name; }
    String getIcon() { return icon; }
    String getColour() { return colour; }
    int getPosition() { return position; }
    boolean isFallback() { return fallback; }
    boolean isArchived() { return archivedAt != null; }
    long getVersion() { return version; }
}
