-- What the learner typed and how close it was, for dictation and fill-in answers.
alter table listening_answers add column submitted_text varchar(500);
alter table listening_answers add column accuracy double;
