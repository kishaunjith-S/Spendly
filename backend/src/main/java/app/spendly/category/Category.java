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
