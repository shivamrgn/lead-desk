-- Keep the oldest lead for each submission ID.
-- Preserve older lead records, but clear duplicate keys.
UPDATE leads
SET submission_id = NULL
WHERE submission_id IS NOT NULL
  AND id NOT IN (
    SELECT MIN(id)
    FROM leads
    WHERE submission_id IS NOT NULL
    GROUP BY submission_id
  );

-- Prevent duplicate submission IDs going forward.
CREATE UNIQUE INDEX idx_leads_submission_id
ON leads (submission_id)
WHERE submission_id IS NOT NULL;