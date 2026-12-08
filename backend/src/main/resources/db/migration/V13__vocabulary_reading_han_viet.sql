-- Optional reading and Sino-Vietnamese reading on a flashcard. Nullable, so existing cards are unchanged.
alter table vocabularies add column reading varchar(100) null;
alter table vocabularies add column han_viet varchar(100) null;
