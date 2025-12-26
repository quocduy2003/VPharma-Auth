SET GLOBAL event_scheduler = ON;

CREATE EVENT IF NOT EXISTS delete_expired_refresh_tokens
ON SCHEDULE EVERY 10 MINUTE
DO
  DELETE FROM RefreshToken WHERE expiresAt < NOW();
