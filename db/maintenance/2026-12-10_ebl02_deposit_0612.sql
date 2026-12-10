-- EBL-02 (Mercato), 6 Dec 2026, Till1 · Malika: a 50.00 bank deposit (slip E4011057263403973) was recorded as a Safe drop, with the
-- slip number as its reason. Made a bank deposit from the drawer, as /shifts/{id}/deposit would have: the movement becomes 'deposit',
-- a bank_deposit row is added, its QRV50 is queued for FACTS (unposted), and the stored Z reports are corrected: the shift's and the
-- day's 6 Dec Z show it as sent to the bank, and every later shift/day Z carries 50.00 less still to deposit.
BEGIN;

UPDATE cash_movement SET kind = 'deposit', reason = 'bag E4011057263403973 · Malika'
WHERE id = '49b98d8a-fe63-4430-a383-89d5e92e7475' AND kind = 'drop';

WITH d AS (
  INSERT INTO bank_deposit (company_id, branch_id, business_day_id, amount, bag_no, taken_by, recorded_by, at, shift_id)
  VALUES ('32f4cffb-b82a-41db-bec7-c11d4c404693', 'e771cde9-a114-4c19-84e1-3e4431c93976', '937be1ab-5fad-4d94-b54d-32207d550cf5', 50.00,
          'E4011057263403973', 'Malika', 'e402af3c-9fab-4df4-93b4-e1c7305d7d18', '2026-12-06 23:25:31.049528+04', 'deffb2f1-3b7e-4d90-b6a9-ebd419a379e3')
  RETURNING id)
INSERT INTO erp_post (company_id, branch_id, kind, deposit_id, doc_no, business_date, amount, xml, status)
SELECT '32f4cffb-b82a-41db-bec7-c11d4c404693', 'e771cde9-a114-4c19-84e1-3e4431c93976', 'deposit', d.id, 'E4011057263403973', '2026-12-06', 50.00,
  '<data><Deposit><DepositId>' || d.id || '</DepositId><DocDate>2026-12-06</DocDate><LocationCode>ERBJM</LocationCode><CashMode>ERBJM Cash</CashMode>'
  || '<BankAccount>2322</BankAccount><Amount>50.00</Amount><SlipNo>E4011057263403973</SlipNo><TakenBy>Malika</TakenBy>'
  || '<Narration>Deposit E4011057263403973 EUROPEAN BAKERY MERCATO 06/12/2026 taken by Malika</Narration></Deposit></data>', 'pending'
FROM d;

-- Malika's 6 Dec shift Z.
UPDATE shift SET z_report = jsonb_set(jsonb_set(jsonb_set(jsonb_set(jsonb_set(z_report,
    '{movements,0,kind}', '"deposit"'), '{movements,0,reason}', '"bag E4011057263403973 · Malika"'),
    '{cash,drops}', '0'), '{cash,deposits}', '50.00'),
    '{toBank}', z_report->'toBank' || '{"deposited": 50.00, "stillToDeposit": 1.45}')
WHERE id = 'deffb2f1-3b7e-4d90-b6a9-ebd419a379e3';

-- The 6 Dec day Z.
UPDATE business_day SET z_report = jsonb_set(jsonb_set(jsonb_set(jsonb_set(jsonb_set(jsonb_set(jsonb_set(z_report,
    '{cash,movements,0,kind}', '"deposit"'), '{cash,movements,0,reason}', '"bag E4011057263403973 · Malika"'),
    '{cash,drops}', '0'), '{cash,deposits}', '50.00'),
    '{deposits}', '[{"at": "2026-12-06T19:25:31.049528Z", "bagNo": "E4011057263403973", "amount": 50.00, "takenBy": "Malika", "factsDoc": null, "factsStatus": "pending", "fromRegister": "Till1"}]'),
    '{depositTotal}', '50.00'),
    '{toBank}', z_report->'toBank' || '{"deposited": 50.00, "stillToDeposit": 1.45}')
WHERE id = '937be1ab-5fad-4d94-b54d-32207d550cf5';

-- Later shifts and days: 50.00 less brought forward and still to deposit.
UPDATE shift s SET z_report = jsonb_set(s.z_report, '{toBank}', s.z_report->'toBank' || jsonb_build_object(
    'broughtForward', (s.z_report->'toBank'->>'broughtForward')::numeric - 50,
    'stillToDeposit', (s.z_report->'toBank'->>'stillToDeposit')::numeric - 50))
FROM branch b WHERE b.id = s.branch_id AND b.code = 'EBL-02' AND s.opened_at >= '2026-12-07' AND s.z_report ? 'toBank';

UPDATE business_day d SET z_report = jsonb_set(d.z_report, '{toBank}', d.z_report->'toBank' || jsonb_build_object(
    'broughtForward', (d.z_report->'toBank'->>'broughtForward')::numeric - 50,
    'stillToDeposit', (d.z_report->'toBank'->>'stillToDeposit')::numeric - 50))
FROM branch b WHERE b.id = d.branch_id AND b.code = 'EBL-02' AND d.date >= '2026-12-07' AND d.z_report ? 'toBank';

-- Check.
SELECT 'shift' t, s.opened_at::date, s.z_report->'toBank' tb FROM shift s JOIN branch b ON b.id = s.branch_id
WHERE b.code = 'EBL-02' AND s.opened_at >= '2026-12-06' AND s.z_report ? 'toBank'
UNION ALL SELECT 'day', d.date, d.z_report->'toBank' FROM business_day d JOIN branch b ON b.id = d.branch_id
WHERE b.code = 'EBL-02' AND d.date >= '2026-12-06' AND d.z_report ? 'toBank' ORDER BY 1, 2;

COMMIT;
