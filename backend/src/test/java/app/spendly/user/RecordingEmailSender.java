package app.spendly.user;

import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.regex.Pattern;

import org.springframework.context.annotation.Primary;
import org.springframework.stereotype.Component;

/** Test only: keeps emails in memory instead of sending them, so tests can read the codes. */
@Component
@Primary
public class RecordingEmailSender implements EmailSender {

    public record Sent(String to, String subject, String body) {}

    private static final Pattern CODE = Pattern.compile("\\b(\\d{6})\\b");

    private final List<Sent> sent = new CopyOnWriteArrayList<>();

    @Override
    public void send(String to, String subject, String body) {
        sent.add(new Sent(to, subject, body));
    }

    public List<Sent> to(String email) {
        return sent.stream().filter(mail -> mail.to().equals(email)).toList();
    }

    /** The 6-digit code in the latest email to this address. */
    public String latestCode(String email) {
        var mails = to(email);
        var matcher = CODE.matcher(mails.getLast().body());
        if (!matcher.find()) throw new AssertionError("No code in the email");
        return matcher.group(1);
    }
}
