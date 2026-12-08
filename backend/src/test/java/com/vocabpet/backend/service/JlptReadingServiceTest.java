package com.vocabpet.backend.service;

import com.vocabpet.backend.dto.JlptReviewRe.JlptReview.*;
import com.vocabpet.backend.entity.Deck;
import com.vocabpet.backend.entity.Vocabulary;
import com.vocabpet.backend.service.JlptReadingService.Hit;
import com.vocabpet.backend.service.JlptReadingService.Index;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.ObjectMapper;

import java.util.Base64;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/** Reading a page: which words of a line are the learner's flashcards, and which OCR lines are usable. */
class JlptReadingServiceTest {

    private static final ObjectMapper MAPPER = new ObjectMapper();
    private static long ids = 0;

    private static Vocabulary card(String word, String reading) {
        return Vocabulary.builder().id(++ids).word(word).reading(reading).meaning("m")
                .deck(Deck.builder().id(1L).name("JLPT N3").build()).build();
    }

    private static List<Hit> match(String line, Vocabulary... cards) {
        return JlptReadingService.match(line, JlptReadingService.segment(line), Index.of(List.of(cards)));
    }

    private static Hit hit(List<Hit> hits, String surface) {
        return hits.stream().filter(h -> h.surface.equals(surface)).findFirst().orElseThrow();
    }

    @Test
    void aSavedWordIsSavedAndEveryWordKeepsItsPlaceInTheLine() {
        String line = "会議は延期します";
        List<Hit> hits = match(line, card("会議", "かいぎ"));
        assertThat(hit(hits, "会議").status).isEqualTo(MatchStatus.SAVED);
        assertThat(hit(hits, "延期").status).isEqualTo(MatchStatus.UNSAVED);
        assertThat(hit(hits, "延期").content).isTrue();
        // Particles and endings are tokens too (they can be selected) but never counted as vocabulary.
        assertThat(hit(hits, "は").content).isFalse();
        // Tokens tile the line: each starts where the previous one ended.
        assertThat(hits.get(0).start).isZero();
        for (int i = 1; i < hits.size(); i++) assertThat(hits.get(i).start).isEqualTo(hits.get(i - 1).end);
        assertThat(hits.get(hits.size() - 1).end).isEqualTo(line.length());
    }

    @Test
    void bracketsAndEverydayVerbsAreNotVocabulary() {
        List<Hit> hits = match("会議(金)をする。この日");
        assertThat(hit(hits, "会議").content).isTrue();
        assertThat(hits).filteredOn(h -> h.surface.equals("(") || h.surface.equals(")") || h.surface.equals("する")
                || h.surface.equals("この")).isNotEmpty().allMatch(h -> !h.content);
    }

    @Test
    void aVerbMatchesItsDictionaryFormButOnlyTheStemIsMarked() {
        List<Hit> hits = match("メールを書いた", card("書く", "かく"));
        Hit stem = hit(hits, "書い");
        assertThat(stem.status).isEqualTo(MatchStatus.SAVED);
        assertThat(stem.base).isEqualTo("書く");
        assertThat(hit(hits, "た").content).isFalse();
    }

    @Test
    void aPartOfALongerWordIsNotMarkedAsLearned() {
        // 会議 is saved; in 部長会議 and 会議室 it is part of other words.
        Vocabulary kaigi = card("会議", "かいぎ");
        assertThat(hit(match("部長会議に出席", kaigi), "会議").status).isEqualTo(MatchStatus.REVIEW);
        assertThat(hit(match("会議室に入る", kaigi), "会議").status).isEqualTo(MatchStatus.REVIEW);
        // A name ending does not make a new word.
        assertThat(hit(match("野村さんが来た", card("野村", "のむら")), "野村").status).isEqualTo(MatchStatus.SAVED);
    }

    @Test
    void aSavedCompoundIsOneWordCoveringItsTokens() {
        String line = "これは部長会議のメールです";
        List<Hit> hits = match(line, card("部長会議", "ぶちょうかいぎ"));
        Hit whole = hit(hits, "部長会議");
        assertThat(whole.status).isEqualTo(MatchStatus.SAVED);
        assertThat(line.substring(whole.start, whole.end)).isEqualTo("部長会議");
        assertThat(hits).noneMatch(h -> h.surface.equals("会議"));
    }

    @Test
    void aKanaWordThatOnlySharesAReadingNeedsConfirmation() {
        List<Hit> hits = match("かく", card("書く", "かく"), card("描く", "かく"));
        assertThat(hits).hasSize(1);
        assertThat(hits.get(0).status).isEqualTo(MatchStatus.REVIEW);
        assertThat(hits.get(0).cards).hasSize(2);
    }

    @Test
    void kanaVariantsAndFullWidthFormsAreTheSameWord() {
        assertThat(hit(match("ラーメンを食べる", card("らーめん", null)), "ラーメン").status).isEqualTo(MatchStatus.SAVED);
        assertThat(JlptReadingService.norm("１２ＡＢ")).isEqualTo("12AB");
        assertThat(JlptReadingService.hira("カタカナ")).isEqualTo("かたかな");
    }

    @Test
    void ocrLinesNeedTextAndABoxInsideTheImage() throws Exception {
        PageLine ok = JlptReadingService.line(MAPPER.readTree("{\"text\":\" 延期 \",\"reading\":null,\"box_2d\":[10,20,50,400]}"));
        assertThat(ok.text()).isEqualTo("延期");
        assertThat(ok.reading()).isNull();
        assertThat(ok.box()).isEqualTo(new Box(10, 20, 50, 400));
        for (String bad : List.of(
                "{\"text\":\"\",\"box_2d\":[10,20,50,400]}",
                "{\"text\":\"あ\"}",
                "{\"text\":\"あ\",\"box_2d\":[10,20,50]}",
                "{\"text\":\"あ\",\"box_2d\":[50,20,10,400]}",
                "{\"text\":\"あ\",\"box_2d\":[10,20,50,1400]}",
                "{\"text\":\"あ\",\"box_2d\":[10,\"x\",50,400]}")) {
            assertThat(JlptReadingService.line(MAPPER.readTree(bad))).as(bad).isNull();
        }
    }

    @Test
    void readPageKeepsUsableLinesAndRefusesOtherAnswers() throws Exception {
        ReaderAiService gemini = mock(ReaderAiService.class);
        when(gemini.isConfigured()).thenReturn(true);
        JlptReadingService service = new JlptReadingService(new JlptWordAiService(gemini, MAPPER), gemini, MAPPER,
                null, null, null, null);
        String png = Base64.getEncoder().encodeToString(new byte[] {1, 2, 3});

        when(gemini.requestGeminiWithImage(anyString(), anyString(), anyString())).thenReturn(
                "[{\"text\":\"これは\",\"box_2d\":[1,2,30,400]},{\"text\":\"\",\"box_2d\":[1,2,3,4]}]");
        assertThat(service.readPage(new OcrRequest(png, "image/jpeg")).lines()).hasSize(1);

        when(gemini.requestGeminiWithImage(anyString(), anyString(), anyString())).thenReturn("[]");
        assertThat(service.readPage(new OcrRequest(png, "image/jpeg")).lines()).isEmpty();

        when(gemini.requestGeminiWithImage(anyString(), anyString(), anyString())).thenReturn("{\"nope\":1}");
        assertThatThrownBy(() -> service.readPage(new OcrRequest(png, "image/jpeg")))
                .isInstanceOf(ResponseStatusException.class).hasMessageContaining("502");

        when(gemini.requestGeminiWithImage(anyString(), anyString(), anyString())).thenReturn("not json");
        assertThatThrownBy(() -> service.readPage(new OcrRequest(png, "image/jpeg")))
                .isInstanceOf(ResponseStatusException.class).hasMessageContaining("502");

        when(gemini.isConfigured()).thenReturn(false);
        assertThatThrownBy(() -> service.readPage(new OcrRequest(png, "image/jpeg"))).hasMessageContaining("503");
    }
}
