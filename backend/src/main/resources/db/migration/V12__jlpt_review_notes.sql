-- JLPT exam review: vocabulary captured from a question (the card itself lives in vocabularies) and grammar notes.
-- Exams are static data in the app, so a question is referenced by exam_id + question_key ("section:group:number").
create table jlpt_vocab_captures (
    id bigint not null auto_increment primary key,
    user_id bigint not null,
    vocabulary_id bigint not null,
    exam_id varchar(64) not null,
    question_key varchar(32) not null,
    attempt_id varchar(64),
    section varchar(16) not null,
    jlpt_level varchar(2) not null,
    exam_year int not null,
    exam_month int not null,
    reading varchar(100),
    han_viet varchar(100),
    example varchar(1000),
    example_meaning varchar(1000),
    note varchar(2000),
    created_at datetime(6) not null,
    constraint uk_jlpt_vocab_capture unique (user_id, vocabulary_id, exam_id, question_key),
    constraint fk_jlpt_capture_user foreign key (user_id) references users (id),
    constraint fk_jlpt_capture_vocab foreign key (vocabulary_id) references vocabularies (id) on delete cascade
);
create index idx_jlpt_capture_question on jlpt_vocab_captures (user_id, exam_id, question_key);

create table jlpt_grammar_notes (
    id bigint not null auto_increment primary key,
    user_id bigint not null,
    grammar_id varchar(64),
    pattern varchar(200) not null,
    meaning varchar(500),
    usage_text varchar(2000),
    example varchar(1000),
    example_meaning varchar(1000),
    note varchar(2000),
    exam_id varchar(64) not null,
    question_key varchar(32) not null,
    attempt_id varchar(64),
    section varchar(16) not null,
    jlpt_level varchar(2) not null,
    exam_year int not null,
    exam_month int not null,
    created_at datetime(6) not null,
    updated_at datetime(6) not null,
    constraint fk_jlpt_note_user foreign key (user_id) references users (id)
);
create index idx_jlpt_note_question on jlpt_grammar_notes (user_id, exam_id, question_key);
