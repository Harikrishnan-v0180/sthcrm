package in.thebotcompany.sthcrm.auth.service;

import java.util.ArrayList;
import java.util.List;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

@Service
public class PasswordService {

  private final PasswordEncoder passwordEncoder;

  public PasswordService(PasswordEncoder passwordEncoder) {
    this.passwordEncoder = passwordEncoder;
  }

  public String encode(String rawPassword) {
    return passwordEncoder.encode(rawPassword);
  }

  public boolean matches(String rawPassword, String encodedPassword) {
    return passwordEncoder.matches(rawPassword, encodedPassword);
  }

  /**
   * Validates password against rules: min 8 chars, 1 upper, 1 lower, 1 digit, 1 special. Returns
   * empty list if valid, otherwise list of violation messages.
   */
  public List<String> validate(String password) {
    List<String> violations = new ArrayList<>();

    if (password == null || password.length() < 8) {
      violations.add("Password must be at least 8 characters");
    }
    if (password == null || !password.matches(".*[A-Z].*")) {
      violations.add("Password must contain at least one uppercase letter");
    }
    if (password == null || !password.matches(".*[a-z].*")) {
      violations.add("Password must contain at least one lowercase letter");
    }
    if (password == null || !password.matches(".*\\d.*")) {
      violations.add("Password must contain at least one digit");
    }
    if (password == null || !password.matches(".*[^a-zA-Z0-9].*")) {
      violations.add("Password must contain at least one special character");
    }

    return violations;
  }
}
