package app.spendly.common;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.stereotype.Component;

/**
 * Counts attempts per key (such as "login:203.0.113.5") over a sliding window, in memory.
 * Enough for one server; a shared store is needed only if a second server is ever added.
 */
@Component
public class RateLimiter {

    private final Map<String, ArrayDeque<Instant>> attempts = new ConcurrentHashMap<>();
    private final Clock clock;

    RateLimiter(Clock clock) {
        this.clock = clock;
    }

    /** Records an attempt, or throws 429 when the key already used its allowance in this window. */
    public void check(String key, int allowed, Duration window) {
        var now = clock.instant();
        attempts.compute(key, (k, times) -> {
            var queue = times == null ? new ArrayDeque<Instant>() : times;
            while (!queue.isEmpty() && !queue.peekFirst().isAfter(now.minus(window))) queue.pollFirst();
            if (queue.size() >= allowed) {
                var retryAfter = Duration.between(now, queue.peekFirst().plus(window)).toSeconds() + 1;
                throw new TooManyRequests(retryAfter);
            }
            queue.addLast(now);
            return queue;
        });
        if (attempts.size() > 50_000) prune(now); // keeps memory bounded under a flood of new addresses
    }

    private void prune(Instant now) {
        attempts.entrySet().removeIf(entry -> entry.getValue().isEmpty()
                || entry.getValue().peekLast().isBefore(now.minus(Duration.ofHours(1))));
    }

    public static class TooManyRequests extends ApiException {
        private final long retryAfterSeconds;

        TooManyRequests(long retryAfterSeconds) {
            super(ApiProblem.TOO_MANY_REQUESTS);
            this.retryAfterSeconds = retryAfterSeconds;
        }

        public long retryAfterSeconds() {
            return retryAfterSeconds;
        }
    }
}
