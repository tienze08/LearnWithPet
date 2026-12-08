package com.vocabpet.backend.service;

import com.vocabpet.backend.dto.JlptReviewRe.JlptReview.*;
import com.vocabpet.backend.entity.*;
import com.vocabpet.backend.entity.enums.Difficulty;
import com.vocabpet.backend.entity.enums.PartOfSpeech;
import com.vocabpet.backend.entity.enums.TangoPartOfSpeech;
import com.vocabpet.backend.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.Locale;
import java.util.Objects;

/**
 * Notes taken while reviewing a JLPT exam. Words become ordinary flashcards (so the existing SRS schedules them);
 * grammar notes are plain notes. Every row belongs to one user and is reached only through that user.
 */
@Service
@RequiredArgsConstructor
public class JlptReviewService {

    private final CurrentUserService currentUserService;
    private final DeckRepository deckRepository;
    private final VocabularyRepository vocabularyRepository;
    private final TangoVocabularyRepository tangoVocabularyRepository;
    private final JlptVocabCaptureRepository captureRepository;
    private final JlptGrammarNoteRepository noteRepository;

    @Transactional
    public VocabSaved saveVocabulary(VocabRequest request) {
        User user = currentUserService.getCurrentUser();
        String word = request.word().strip();
        String reading = blankToNull(request.reading());
        Source src = request.source();

        boolean linked = true;
        Vocabulary vocabulary;
        if (request.linkVocabularyId() != null) {
            vocabulary = vocabularyRepository.findByIdAndDeckUserId(request.linkVocabularyId(), user.getId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy flashcard"));
        } else {
            vocabulary = vocabularyRepository.findByDeckUserId(user.getId()).stream()
                    .filter(v -> word.equals(v.getWord()))
                    .findFirst().orElse(null);
        }
        if (vocabulary == null) {
            linked = false;
            vocabulary = vocabularyRepository.save(newCard(user, request, word, reading));
        }

        JlptVocabCapture existing = captureRepository
                .findByUserIdAndVocabularyIdAndSourceExamIdAndSourceQuestionKey(
                        user.getId(), vocabulary.getId(), src.examId(), src.questionKey())
                .orElse(null);
        if (existing != null) return new VocabSaved(toNote(existing), true, false);

        JlptVocabCapture capture = captureRepository.save(JlptVocabCapture.builder()
                .user(user).vocabulary(vocabulary).source(toSource(src))
                .reading(reading).hanViet(blankToNull(request.hanViet()))
                .example(blankToNull(request.example())).exampleMeaning(blankToNull(request.exampleMeaning()))
                .note(blankToNull(request.note())).createdAt(Instant.now()).build());
        return new VocabSaved(toNote(capture), linked, true);
    }

    @Transactional
    public GrammarNote saveGrammar(GrammarRequest request) {
        Instant now = Instant.now();
        JlptGrammarNote note = JlptGrammarNote.builder().user(currentUserService.getCurrentUser())
                .source(toSource(request.source())).createdAt(now).updatedAt(now).build();
        return toNote(noteRepository.save(apply(note, request)));
    }

    @Transactional
    public GrammarNote updateGrammar(Long id, GrammarRequest request) {
        JlptGrammarNote note = ownedNote(id);
        apply(note, request);
        note.setUpdatedAt(Instant.now());
        return toNote(note);
    }

    @Transactional
    public void deleteGrammar(Long id) {
        noteRepository.delete(ownedNote(id));
    }

    /** Removes only the note: the flashcard stays, with its review history. */
    @Transactional
    public void deleteCapture(Long id) {
        User user = currentUserService.getCurrentUser();
        JlptVocabCapture capture = captureRepository.findById(id)
                .filter(c -> c.getUser().getId().equals(user.getId()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy ghi chú"));
        captureRepository.delete(capture);
    }

    @Transactional(readOnly = true)
    public QuestionNotes forQuestion(String examId, String questionKey) {
        Long userId = currentUserService.getCurrentUser().getId();
        return new QuestionNotes(
                captureRepository.findByUserIdAndSourceExamIdAndSourceQuestionKeyOrderByCreatedAtAsc(userId, examId, questionKey)
                        .stream().map(this::toNote).toList(),
                noteRepository.findByUserIdAndSourceExamIdAndSourceQuestionKeyOrderByCreatedAtAsc(userId, examId, questionKey)
                        .stream().map(this::toNote).toList());
    }

    /** Everything saved from exams, newest first; each filter is optional. */
    @Transactional(readOnly = true)
    public QuestionNotes notebook(String level, String examId, String section, String q) {
        Long userId = currentUserService.getCurrentUser().getId();
        String needle = q == null ? "" : q.strip().toLowerCase(Locale.ROOT);
        return new QuestionNotes(
                captureRepository.findByUserIdOrderByCreatedAtDesc(userId).stream()
                        .filter(c -> matches(c.getSource(), level, examId, section))
                        .filter(c -> contains(needle, c.getVocabulary().getWord(), c.getReading(), c.getHanViet(),
                                c.getVocabulary().getMeaning()))
                        .map(this::toNote).toList(),
                noteRepository.findByUserIdOrderByCreatedAtDesc(userId).stream()
                        .filter(n -> matches(n.getSource(), level, examId, section))
                        .filter(n -> contains(needle, n.getPattern(), n.getMeaning(), n.getUsage()))
                        .map(this::toNote).toList());
    }

    private Vocabulary newCard(User user, VocabRequest r, String word, String reading) {
        String level = r.source().level();
        String deckName = "JLPT " + level;
        Deck deck = deckRepository.findFirstByUserAndName(user, deckName)
                .orElseGet(() -> deckRepository.save(Deck.builder().name(deckName)
                        .description("Từ vựng gặp trong đề thi " + level).emoji("🇯🇵").color("green").user(user).build()));
        // A catalog word gives the card its kana and romaji; otherwise the card keeps the reading itself.
        TangoVocabulary tango = reading == null ? null
                : tangoVocabularyRepository.findByKanaAndExpressionKey(reading, TangoVocabulary.keyFor(word)).orElse(null);
        String example = joinLines(r.example(), r.exampleMeaning());
        return Vocabulary.builder().word(word).meaning(r.meaning().strip()).example(example)
                .reading(reading).hanViet(blankToNull(r.hanViet()))
                .difficulty(Difficulty.MEDIUM).partOfSpeech(partOfSpeech(tango, r))
                .tangoVocabulary(tango).deck(deck).build();
    }

    /** A catalog word that names its part of speech decides it (quick add sends a default); OTHER leaves the choice to the learner. */
    private static PartOfSpeech partOfSpeech(TangoVocabulary tango, VocabRequest r) {
        TangoPartOfSpeech p = tango == null ? null : tango.getPartOfSpeech();
        return p == null || p == TangoPartOfSpeech.OTHER ? r.partOfSpeech() : TangoDeckService.toPartOfSpeech(p);
    }

    private JlptGrammarNote apply(JlptGrammarNote n, GrammarRequest r) {
        n.setGrammarId(blankToNull(r.grammarId()));
        n.setPattern(r.pattern().strip());
        n.setMeaning(blankToNull(r.meaning()));
        n.setUsage(blankToNull(r.usage()));
        n.setExample(blankToNull(r.example()));
        n.setExampleMeaning(blankToNull(r.exampleMeaning()));
        n.setNote(blankToNull(r.note()));
        return n;
    }

    private JlptGrammarNote ownedNote(Long id) {
        return noteRepository.findByIdAndUserId(id, currentUserService.getCurrentUser().getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy ghi chú"));
    }

    private static boolean matches(JlptSource s, String level, String examId, String section) {
        return (isBlank(level) || level.equals(s.getLevel()))
                && (isBlank(examId) || examId.equals(s.getExamId()))
                && (isBlank(section) || section.equals(s.getSection()));
    }

    private static boolean contains(String needle, String... fields) {
        if (needle.isEmpty()) return true;
        for (String f : fields) if (f != null && f.toLowerCase(Locale.ROOT).contains(needle)) return true;
        return false;
    }

    private static boolean isBlank(String s) {
        return s == null || s.isBlank();
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.strip();
    }

    private static String joinLines(String a, String b) {
        String x = blankToNull(a), y = blankToNull(b);
        return x == null ? y : y == null ? x : x + "\n" + y;
    }

    private static JlptSource toSource(Source s) {
        return new JlptSource(s.examId(), s.questionKey(), blankToNull(s.attemptId()), s.section(), s.level(),
                s.examYear(), s.examMonth());
    }

    private static Source fromSource(JlptSource s) {
        return new Source(s.getExamId(), s.getQuestionKey(), s.getAttemptId(), s.getSection(), s.getLevel(),
                s.getExamYear(), s.getExamMonth());
    }

    private VocabNote toNote(JlptVocabCapture c) {
        Vocabulary v = c.getVocabulary();
        Deck deck = Objects.requireNonNull(v.getDeck());
        return new VocabNote(c.getId(), v.getId(), deck.getId(), deck.getName(), v.getWord(), c.getReading(),
                c.getHanViet(), v.getMeaning(), c.getExample(), c.getExampleMeaning(), c.getNote(),
                fromSource(c.getSource()), c.getCreatedAt());
    }

    private GrammarNote toNote(JlptGrammarNote n) {
        return new GrammarNote(n.getId(), n.getGrammarId(), n.getPattern(), n.getMeaning(), n.getUsage(),
                n.getExample(), n.getExampleMeaning(), n.getNote(), fromSource(n.getSource()), n.getCreatedAt(),
                n.getUpdatedAt());
    }
}
