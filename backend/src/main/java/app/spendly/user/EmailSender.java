package app.spendly.user;

/** Sends one plain-text email. Tests swap in a recorder; production uses SMTP. */
public interface EmailSender {
    void send(String to, String subject, String body);
}
