-- Las cortesías de colección también consumen el límite y la espera por cliente.
DROP TRIGGER coupon_limits;
CREATE TRIGGER coupon_limits BEFORE INSERT ON coupons BEGIN
 SELECT CASE WHEN (SELECT paused FROM settings WHERE id=1)=1 THEN RAISE(ABORT,'paused') END;
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM campaigns WHERE id=NEW.campaign_id AND active=1 AND version=NEW.campaign_version AND starts_at<=unixepoch() AND ends_at>unixepoch()) THEN RAISE(ABORT,'campaign_changed') END;
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM stickers WHERE id=NEW.sticker_id AND campaign_id=NEW.campaign_id AND active=1 AND version=NEW.sticker_version) THEN RAISE(ABORT,'sticker_changed') END;
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM rewards WHERE id=NEW.reward_id AND campaign_id=NEW.campaign_id AND active=1 AND version=NEW.reward_version) THEN RAISE(ABORT,'reward_changed') END;
 SELECT CASE WHEN (SELECT count(*) FROM coupons WHERE campaign_id=NEW.campaign_id)>=(SELECT max_awards FROM campaigns WHERE id=NEW.campaign_id) THEN RAISE(ABORT,'campaign_empty') END;
 SELECT CASE WHEN (SELECT count(*) FROM coupons WHERE sticker_id=NEW.sticker_id)>=(SELECT max_awards FROM stickers WHERE id=NEW.sticker_id) THEN RAISE(ABORT,'sticker_empty') END;
 SELECT CASE WHEN (SELECT count(*) FROM coupons WHERE reward_id=NEW.reward_id)>=(SELECT max_awards FROM rewards WHERE id=NEW.reward_id) THEN RAISE(ABORT,'reward_empty') END;
 SELECT CASE WHEN (SELECT coalesce(sum(reserved_cents),0) FROM coupons WHERE campaign_id=NEW.campaign_id)+NEW.reserved_cents>(SELECT budget_cents FROM campaigns WHERE id=NEW.campaign_id) THEN RAISE(ABORT,'budget_empty') END;
 SELECT CASE WHEN (SELECT count(*) FROM coupons WHERE customer_id=NEW.customer_id AND campaign_id=NEW.campaign_id)>=(SELECT max_per_customer FROM campaigns WHERE id=NEW.campaign_id) THEN RAISE(ABORT,'customer_limit') END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM coupons WHERE customer_id=NEW.customer_id AND campaign_id=NEW.campaign_id AND issued_at>unixepoch()-(SELECT cooldown_seconds FROM campaigns WHERE id=NEW.campaign_id)) THEN RAISE(ABORT,'cooldown') END;
 SELECT CASE WHEN NEW.kind='collection' AND (NOT EXISTS(SELECT 1 FROM campaigns WHERE id=NEW.campaign_id AND collection_reward_id=NEW.reward_id AND json_array_length(collection_stickers)>0) OR EXISTS(SELECT 1 FROM campaigns c,json_each(c.collection_stickers) j WHERE c.id=NEW.campaign_id AND NOT EXISTS(SELECT 1 FROM stamps s WHERE s.customer_id=NEW.customer_id AND s.campaign_id=NEW.campaign_id AND s.sticker_id=j.value))) THEN RAISE(ABORT,'collection_incomplete') END;
END;
