-- Applied to Supabase project: love (saqvuapujqryafyjitpb)
-- Increase love-photos storage bucket single-file size limit from 10MB to 50MB (52,428,800 bytes)

update storage.buckets
set file_size_limit = 52428800
where id = 'love-photos';
