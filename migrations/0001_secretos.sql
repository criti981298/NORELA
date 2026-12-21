PRAGMA foreign_keys = ON;
CREATE TABLE settings (id INTEGER PRIMARY KEY CHECK(id=1), paused INTEGER NOT NULL DEFAULT 1 CHECK(paused IN (0,1)));
INSERT INTO settings(id) VALUES(1);
CREATE TABLE campaigns (
 id TEXT PRIMARY KEY, name TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 0,
 starts_at INTEGER NOT NULL, ends_at INTEGER NOT NULL CHECK(ends_at>starts_at),
 max_awards INTEGER NOT NULL CHECK(max_awards>0), max_per_customer INTEGER NOT NULL DEFAULT 1 CHECK(max_per_customer>0),
 max_attempts INTEGER NOT NULL DEFAULT 5 CHECK(max_attempts>0), cooldown_seconds INTEGER NOT NULL DEFAULT 86400 CHECK(cooldown_seconds>=0),
 budget_cents INTEGER NOT NULL CHECK(budget_cents>=0), rules TEXT NOT NULL DEFAULT '{}',
 collection_reward_id TEXT, collection_stickers TEXT NOT NULL DEFAULT '[]', version INTEGER NOT NULL DEFAULT 1,
 created_at INTEGER NOT NULL DEFAULT(unixepoch())
);
CREATE TABLE rewards (
 id TEXT PRIMARY KEY, campaign_id TEXT NOT NULL REFERENCES campaigns(id), name TEXT NOT NULL,
 type TEXT NOT NULL CHECK(type IN ('percent','fixed','drink','dessert','two_for_one','extra','upgrade','special')),
 active INTEGER NOT NULL DEFAULT 0, max_awards INTEGER NOT NULL CHECK(max_awards>0), weight INTEGER NOT NULL DEFAULT 1 CHECK(weight>0),
 validity_hours INTEGER NOT NULL CHECK(validity_hours>0), config TEXT NOT NULL, rules TEXT NOT NULL DEFAULT '{}',
 version INTEGER NOT NULL DEFAULT 1, created_at INTEGER NOT NULL DEFAULT(unixepoch())
);
CREATE TABLE stickers (
 id TEXT PRIMARY KEY, token TEXT NOT NULL UNIQUE, name TEXT NOT NULL, campaign_id TEXT NOT NULL REFERENCES campaigns(id),
 active INTEGER NOT NULL DEFAULT 0, location TEXT NOT NULL, latitude REAL, longitude REAL,
 proximity INTEGER NOT NULL DEFAULT 0, radius_m INTEGER NOT NULL DEFAULT 150 CHECK(radius_m BETWEEN 10 AND 5000),
 max_awards INTEGER NOT NULL CHECK(max_awards>0), reward_id TEXT REFERENCES rewards(id), golden_reward_id TEXT REFERENCES rewards(id),
 mode TEXT NOT NULL DEFAULT 'static' CHECK(mode IN ('static','dynamic')), clue TEXT NOT NULL DEFAULT '',
 stamp TEXT NOT NULL DEFAULT 'taza', version INTEGER NOT NULL DEFAULT 1, created_at INTEGER NOT NULL DEFAULT(unixepoch())
);
CREATE TABLE customers (id TEXT PRIMARY KEY, phone_key TEXT NOT NULL UNIQUE, created_at INTEGER NOT NULL DEFAULT(unixepoch()));
CREATE TABLE sessions (id TEXT PRIMARY KEY, customer_id TEXT NOT NULL REFERENCES customers(id), expires_at INTEGER NOT NULL);
CREATE TABLE challenges (id TEXT PRIMARY KEY, phone_key TEXT NOT NULL, provider_sid TEXT NOT NULL, browser_key TEXT NOT NULL, expires_at INTEGER NOT NULL, used INTEGER NOT NULL DEFAULT 0);
CREATE TABLE grants (id TEXT PRIMARY KEY, sticker_id TEXT NOT NULL REFERENCES stickers(id), sticker_version INTEGER NOT NULL, expires_at INTEGER NOT NULL);
CREATE TABLE nfc_nonces (nonce TEXT PRIMARY KEY, sticker_id TEXT NOT NULL REFERENCES stickers(id), expires_at INTEGER NOT NULL);
CREATE TABLE employees (email TEXT PRIMARY KEY, role TEXT NOT NULL CHECK(role IN ('admin','cashier')), active INTEGER NOT NULL DEFAULT 1);
CREATE TABLE rate_limits (key TEXT PRIMARY KEY, hits INTEGER NOT NULL, expires_at INTEGER NOT NULL);
CREATE TABLE scans (id TEXT PRIMARY KEY, sticker_id TEXT NOT NULL REFERENCES stickers(id), customer_id TEXT REFERENCES customers(id), device_key TEXT NOT NULL, created_at INTEGER NOT NULL DEFAULT(unixepoch()));
CREATE TABLE participations (id TEXT PRIMARY KEY, customer_id TEXT NOT NULL REFERENCES customers(id), campaign_id TEXT NOT NULL REFERENCES campaigns(id), request_key TEXT NOT NULL, created_at INTEGER NOT NULL DEFAULT(unixepoch()), UNIQUE(customer_id,campaign_id,request_key));
CREATE TABLE coupons (
 id TEXT PRIMARY KEY, folio TEXT NOT NULL UNIQUE, customer_id TEXT NOT NULL REFERENCES customers(id),
 campaign_id TEXT NOT NULL REFERENCES campaigns(id), sticker_id TEXT NOT NULL REFERENCES stickers(id), reward_id TEXT NOT NULL REFERENCES rewards(id),
 request_key TEXT NOT NULL, kind TEXT NOT NULL DEFAULT 'standard' CHECK(kind IN ('standard','collection')),
 campaign_version INTEGER NOT NULL, sticker_version INTEGER NOT NULL, reward_version INTEGER NOT NULL,
 snapshot TEXT NOT NULL, reserved_cents INTEGER NOT NULL CHECK(reserved_cents>=0),
 issued_at INTEGER NOT NULL, expires_at INTEGER NOT NULL CHECK(expires_at>issued_at),
 state TEXT NOT NULL DEFAULT 'available' CHECK(state IN ('available','redeemed','expired','cancelled','blocked')),
 redeemed_at INTEGER, redeemed_by TEXT, UNIQUE(customer_id,campaign_id,request_key)
);
CREATE UNIQUE INDEX collection_once ON coupons(customer_id,campaign_id) WHERE kind='collection';
CREATE INDEX coupon_customer_campaign ON coupons(customer_id,campaign_id,kind,issued_at);
CREATE INDEX coupon_campaign ON coupons(campaign_id);
CREATE INDEX coupon_sticker ON coupons(sticker_id);
CREATE INDEX coupon_reward ON coupons(reward_id);
CREATE INDEX participation_customer ON participations(customer_id,campaign_id);
CREATE INDEX scan_time ON scans(created_at,sticker_id);
CREATE TABLE stamps (customer_id TEXT NOT NULL REFERENCES customers(id), campaign_id TEXT NOT NULL REFERENCES campaigns(id), sticker_id TEXT NOT NULL REFERENCES stickers(id), created_at INTEGER NOT NULL DEFAULT(unixepoch()), PRIMARY KEY(customer_id,campaign_id,sticker_id));
CREATE TABLE qr_tokens (id TEXT PRIMARY KEY, coupon_id TEXT NOT NULL REFERENCES coupons(id), expires_at INTEGER NOT NULL, created_at INTEGER NOT NULL);
CREATE INDEX qr_coupon ON qr_tokens(coupon_id);
CREATE TABLE redemptions (id TEXT PRIMARY KEY, coupon_id TEXT NOT NULL UNIQUE REFERENCES coupons(id), qr_key TEXT NOT NULL, employee TEXT NOT NULL, receipt_total_cents INTEGER NOT NULL CHECK(receipt_total_cents>=0), discount_cents INTEGER NOT NULL CHECK(discount_cents>=0 AND discount_cents<=receipt_total_cents), reference TEXT NOT NULL, created_at INTEGER NOT NULL);
CREATE TABLE audit (id INTEGER PRIMARY KEY AUTOINCREMENT, actor TEXT NOT NULL, action TEXT NOT NULL, target TEXT, detail TEXT NOT NULL DEFAULT '{}', created_at INTEGER NOT NULL DEFAULT(unixepoch()));
CREATE INDEX audit_time ON audit(created_at);

-- Las invariantes se vuelven a comprobar dentro de la misma escritura, con el
-- bloqueo de SQLite. Dos solicitudes simultáneas no pueden exceder ningún cupo.
CREATE TRIGGER coupon_limits BEFORE INSERT ON coupons BEGIN
 SELECT CASE WHEN (SELECT paused FROM settings WHERE id=1)=1 THEN RAISE(ABORT,'paused') END;
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM campaigns WHERE id=NEW.campaign_id AND active=1 AND version=NEW.campaign_version AND starts_at<=unixepoch() AND ends_at>unixepoch()) THEN RAISE(ABORT,'campaign_changed') END;
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM stickers WHERE id=NEW.sticker_id AND campaign_id=NEW.campaign_id AND active=1 AND version=NEW.sticker_version) THEN RAISE(ABORT,'sticker_changed') END;
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM rewards WHERE id=NEW.reward_id AND campaign_id=NEW.campaign_id AND active=1 AND version=NEW.reward_version) THEN RAISE(ABORT,'reward_changed') END;
 SELECT CASE WHEN (SELECT count(*) FROM coupons WHERE campaign_id=NEW.campaign_id)>=(SELECT max_awards FROM campaigns WHERE id=NEW.campaign_id) THEN RAISE(ABORT,'campaign_empty') END;
 SELECT CASE WHEN (SELECT count(*) FROM coupons WHERE sticker_id=NEW.sticker_id)>=(SELECT max_awards FROM stickers WHERE id=NEW.sticker_id) THEN RAISE(ABORT,'sticker_empty') END;
 SELECT CASE WHEN (SELECT count(*) FROM coupons WHERE reward_id=NEW.reward_id)>=(SELECT max_awards FROM rewards WHERE id=NEW.reward_id) THEN RAISE(ABORT,'reward_empty') END;
 SELECT CASE WHEN (SELECT coalesce(sum(reserved_cents),0) FROM coupons WHERE campaign_id=NEW.campaign_id)+NEW.reserved_cents>(SELECT budget_cents FROM campaigns WHERE id=NEW.campaign_id) THEN RAISE(ABORT,'budget_empty') END;
 SELECT CASE WHEN NEW.kind='standard' AND (SELECT count(*) FROM coupons WHERE customer_id=NEW.customer_id AND campaign_id=NEW.campaign_id AND kind='standard')>=(SELECT max_per_customer FROM campaigns WHERE id=NEW.campaign_id) THEN RAISE(ABORT,'customer_limit') END;
 SELECT CASE WHEN NEW.kind='standard' AND EXISTS(SELECT 1 FROM coupons WHERE customer_id=NEW.customer_id AND campaign_id=NEW.campaign_id AND kind='standard' AND issued_at>unixepoch()-(SELECT cooldown_seconds FROM campaigns WHERE id=NEW.campaign_id)) THEN RAISE(ABORT,'cooldown') END;
 SELECT CASE WHEN NEW.kind='collection' AND (NOT EXISTS(SELECT 1 FROM campaigns WHERE id=NEW.campaign_id AND collection_reward_id=NEW.reward_id AND json_array_length(collection_stickers)>0) OR EXISTS(SELECT 1 FROM campaigns c,json_each(c.collection_stickers) j WHERE c.id=NEW.campaign_id AND NOT EXISTS(SELECT 1 FROM stamps s WHERE s.customer_id=NEW.customer_id AND s.campaign_id=NEW.campaign_id AND s.sticker_id=j.value))) THEN RAISE(ABORT,'collection_incomplete') END;
END;
CREATE TRIGGER coupon_history AFTER INSERT ON coupons BEGIN
 INSERT INTO stamps(customer_id,campaign_id,sticker_id) VALUES(NEW.customer_id,NEW.campaign_id,NEW.sticker_id) ON CONFLICT DO NOTHING;
 INSERT INTO audit(actor,action,target,detail) VALUES(NEW.customer_id,'coupon.issued',NEW.id,json_object('campaign',NEW.campaign_id,'reward',NEW.reward_id));
END;
CREATE TRIGGER redemption_guard BEFORE INSERT ON redemptions BEGIN
 SELECT CASE WHEN (SELECT paused FROM settings WHERE id=1)=1 THEN RAISE(ABORT,'paused') END;
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM coupons WHERE id=NEW.coupon_id AND state='available' AND expires_at>unixepoch()) THEN RAISE(ABORT,'coupon_unavailable') END;
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM qr_tokens WHERE id=NEW.qr_key AND coupon_id=NEW.coupon_id AND expires_at>unixepoch()) THEN RAISE(ABORT,'qr_expired') END;
END;
CREATE TRIGGER redemption_history AFTER INSERT ON redemptions BEGIN
 UPDATE coupons SET state='redeemed',redeemed_at=NEW.created_at,redeemed_by=NEW.employee WHERE id=NEW.coupon_id;
 DELETE FROM qr_tokens WHERE coupon_id=NEW.coupon_id;
 INSERT INTO audit(actor,action,target,detail) VALUES(NEW.employee,'coupon.redeemed',NEW.coupon_id,json_object('discount_cents',NEW.discount_cents,'reference',NEW.reference));
END;
