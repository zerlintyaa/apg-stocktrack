ALTER TABLE public.stock_transactions
ADD COLUMN IF NOT EXISTS event_name text;

UPDATE public.stock_transactions
SET event_name = (
  CASE transaction_type
    WHEN 'incoming' THEN 'Barang Masuk'
    WHEN 'outgoing' THEN 'Barang Keluar'
    WHEN 'return' THEN 'Retur'
    ELSE 'Event Stok'
  END
) || ' - ' || COALESCE(NULLIF(transaction_code, ''), id::text)
WHERE event_name IS NULL OR btrim(event_name) = '';

ALTER TABLE public.stock_transactions
ALTER COLUMN event_name SET NOT NULL;
