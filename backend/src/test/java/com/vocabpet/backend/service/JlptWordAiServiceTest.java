package com.vocabpet.backend.service;

import com.vocabpet.backend.dto.JlptReviewRe.JlptReview.*;
import com.vocabpet.backend.dto.ReaderAi.GeminiGenerateContentRequest;
import com.vocabpet.backend.entity.enums.PartOfSpeech;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.ObjectMapper;

import java.util.Base64;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

/** Reading text off a cropped image and defining a word: validation, cleaning, and nothing but Gemini is called. */
class JlptWordAiServiceTest {

    private final ReaderAiService gemini = mock(ReaderAiService.class);
    private final ObjectMapper mapper = new ObjectMapper();
    private final JlptWordAiService service = new JlptWordAiService(gemini, mapper);
    private final String png = Base64.getEncoder().encodeToString(new byte[] {1, 2, 3});

    @Test
    void readsTextFromTheImageAndStripsSpaces() throws Exception {
        when(gemini.isConfigured()).thenReturn(true);
        when(gemini.requestGeminiWithImage(anyString(), eq("image/png"), eq(png)))
                .thenReturn("{\"text\":\"延 期\\n する\"}");
        assertThat(service.readText(new OcrRequest(png, "image/png")).text()).isEqualTo("延期する");
    }

    @Test
    void cutsTextToWhatAWordCanBe() {
        assertThat(JlptWordAiService.clean("あ".repeat(100))).hasSize(JlptWordAiService.MAX_TEXT);
        assertThat(JlptWordAiService.clean(null)).isEmpty();
    }

    @Test
    void rejectsImagesThatAreNotBase64OrAreTooBig() {
        when(gemini.isConfigured()).thenReturn(true);
        assertThatThrownBy(() -> service.readText(new OcrRequest("***", "image/png")))
                .isInstanceOf(ResponseStatusException.class).hasMessageContaining("400");
        String big = Base64.getEncoder().encodeToString(new byte[1_500_001]);
        assertThatThrownBy(() -> service.readText(new OcrRequest(big, "image/png")))
                .isInstanceOf(ResponseStatusException.class).hasMessageContaining("400");
        verifyNoInteractions(ignoreStubs(gemini));
    }

    @Test
    void unconfiguredAiIsReportedNotFaked() {
        when(gemini.isConfigured()).thenReturn(false);
        assertThatThrownBy(() -> service.readText(new OcrRequest(png, "image/png"))).hasMessageContaining("503");
        assertThatThrownBy(() -> service.define(new DefineRequest("延期", null))).hasMessageContaining("503");
    }

    @Test
    void definesAWordAndIgnoresAnUnknownPartOfSpeech() throws Exception {
        when(gemini.isConfigured()).thenReturn(true);
        when(gemini.requestGemini(anyString()))
                .thenReturn("{\"reading\":\"えんき\",\"meaning\":\"Hoãn lại\",\"partOfSpeech\":\"NOUN\"}")
                .thenReturn("{\"reading\":\"えんき\",\"meaning\":\"Hoãn lại\",\"partOfSpeech\":\"WHATEVER\"}");
        assertThat(service.define(new DefineRequest("延期", "会議を延期する。")))
                .isEqualTo(new Definition("えんき", "Hoãn lại", PartOfSpeech.NOUN));
        assertThat(service.define(new DefineRequest("延期", null)).partOfSpeech()).isNull();
    }

    @Test
    void emptyMeaningIsAFailureNotAFakeAnswer() throws Exception {
        when(gemini.isConfigured()).thenReturn(true);
        when(gemini.requestGemini(anyString())).thenReturn("{\"reading\":\"x\",\"meaning\":\"\"}");
        assertThatThrownBy(() -> service.define(new DefineRequest("延期", null))).hasMessageContaining("502");
    }

    @Test
    void geminiRequestLeavesOutTheUnusedPartField() {
        var text = mapper.writeValueAsString(new GeminiGenerateContentRequest.Part("hi"));
        assertThat(text).contains("\"text\"").doesNotContain("inlineData");
        var image = mapper.writeValueAsString(new GeminiGenerateContentRequest.Part(null,
                new GeminiGenerateContentRequest.InlineData("image/png", "AAA")));
        assertThat(image).contains("inlineData", "image/png").doesNotContain("\"text\"");
    }
}
