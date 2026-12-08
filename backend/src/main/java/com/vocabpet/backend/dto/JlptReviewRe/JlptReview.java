package com.vocabpet.backend.dto.JlptReviewRe;

import com.vocabpet.backend.entity.enums.PartOfSpeech;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.time.Instant;
import java.util.List;

/** Request and response shapes of the JLPT review notes API. */
public final class JlptReview {

    private JlptReview() {}

    public record Source(
            @NotBlank @Size(max = 64) String examId,
            @NotBlank @Size(max = 32) @Pattern(regexp = "[a-z]+:\\d+:\\d+") String questionKey,
            @Size(max = 64) String attemptId,
            @NotBlank @Size(max = 16) String section,
            @NotBlank @Pattern(regexp = "N[1-5]") String level,
            @Min(1990) @Max(2100) int examYear,
            @Min(1) @Max(12) int examMonth) {}

    public record VocabRequest(
            @NotNull @Valid Source source,
            @NotBlank @Size(max = 100) String word,
            @Size(max = 100) String reading,
            @Size(max = 100) String hanViet,
            @NotBlank @Size(max = 500) String meaning,
            @NotNull PartOfSpeech partOfSpeech,
            @Size(max = 1000) String example,
            @Size(max = 1000) String exampleMeaning,
            @Size(max = 2000) String note,
            /** An existing flashcard to link instead of creating one. */
            Long linkVocabularyId) {}

    public record GrammarRequest(
            @NotNull @Valid Source source,
            @Size(max = 64) String grammarId,
            @NotBlank @Size(max = 200) String pattern,
            @Size(max = 500) String meaning,
            @Size(max = 2000) String usage,
            @Size(max = 1000) String example,
            @Size(max = 1000) String exampleMeaning,
            @Size(max = 2000) String note) {}

    public record VocabNote(
            Long id, Long vocabularyId, Long deckId, String deckName, String word, String reading, String hanViet,
            String meaning, String example, String exampleMeaning, String note, Source source, Instant createdAt) {}

    /** {@code linked}: the word was already a flashcard, so the capture points at it instead of a new card. */
    public record VocabSaved(VocabNote note, boolean linked, boolean created) {}

    public record GrammarNote(
            Long id, String grammarId, String pattern, String meaning, String usage, String example,
            String exampleMeaning, String note, Source source, Instant createdAt, Instant updatedAt) {}

    public record QuestionNotes(List<VocabNote> vocabulary, List<GrammarNote> grammar) {}

    public record TutorRequest(
            @NotBlank @Size(max = 500) String question,
            @NotBlank @Size(max = 64) String examId,
            @Size(max = 300) String examName,
            @Pattern(regexp = "N[1-5]") String level,
            @Size(max = 100) String section,
            @Size(max = 4000) String instruction,
            @Size(max = 6000) String passage,
            @Size(max = 2000) String prompt,
            @Size(max = 8) List<@Size(max = 500) String> choices,
            Integer correctChoice,
            Integer chosenChoice) {}

    public record TutorAnswer(String answer) {}

    /** A cropped region of an exam page, base64 without the data-URL prefix. About 1.5 MB of image at most. */
    public record OcrRequest(
            @NotBlank @Size(max = 2_000_000) String imageBase64,
            @NotBlank @Pattern(regexp = "image/(png|jpeg|webp)") String mimeType) {}

    public record OcrResult(String text) {}

    public record DefineRequest(
            @NotBlank @Size(max = 40) String word,
            @Size(max = 300) String sentence) {}

    /** An AI suggestion for the vocabulary form; the learner edits it before saving. */
    public record Definition(String reading, String meaning, PartOfSpeech partOfSpeech) {}

    /** Box of a text line in a page image, 0-1000 on both axes, as Gemini returns it: [ymin, xmin, ymax, xmax]. */
    public record Box(int ymin, int xmin, int ymax, int xmax) {}

    /** One line of printed text. `reading` is the furigana, only when it is printed and legible. */
    public record PageLine(String text, String reading, Box box) {}

    public record PageText(List<PageLine> lines) {}

    public record AnalyzeRequest(@NotNull @Size(max = 120) List<@NotNull @Size(max = 400) String> lines) {}

    public enum MatchStatus { SAVED, UNSAVED, REVIEW }

    /** A flashcard of the signed-in learner. */
    public record Card(Long id, String word, String reading, String hanViet, String meaning,
                       Long deckId, String deckName, String srsStatus) {}

    /** Reading and meaning of a catalog word, offered for a word that is not a flashcard yet. */
    public record Suggestion(String reading, String meaning) {}

    /** A word in a line: characters start..end of the line. Only content words are matched against flashcards. */
    public record WordToken(String surface, int start, int end, String base, String reading, boolean content,
                            MatchStatus status, Card card, List<Card> candidates, Suggestion suggestion,
                            String note) {}

    public record PageAnalysis(List<List<WordToken>> lines) {}
}
