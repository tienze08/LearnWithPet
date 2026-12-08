package com.vocabpet.backend.service;

import com.vocabpet.backend.dto.JlptReviewRe.JlptReview.TutorAnswer;
import com.vocabpet.backend.dto.JlptReviewRe.JlptReview.TutorRequest;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import tools.jackson.databind.ObjectMapper;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

/** The tutor sends the whole exam question to the AI and keeps nothing. */
class JlptTutorServiceTest {

    private final ReaderAiService gemini = mock(ReaderAiService.class);
    private final JlptTutorService tutor = new JlptTutorService(gemini, new ObjectMapper());

    private static TutorRequest request() {
        return new TutorRequest("Vì sao đáp án 2 đúng?", "n3-2024-07", "JLPT N3 – 07/2024", "N3", "文法",
                "つぎの文の（　）に入れなさい。", "来月から日本へ行く。", "毎日勉強する（　）。",
                List.of("ことになった", "ことにした"), 1, 0);
    }

    @Test
    void promptCarriesTheExamContextAndTheLearnersQuestion() throws Exception {
        String prompt = tutor.prompt(request());
        assertThat(prompt).contains("Vì sao đáp án 2 đúng?", "JLPT N3", "N3", "文法", "来月から日本へ行く。",
                "毎日勉強する", "ことになった", "ことにした", "\"correctChoice\":1", "\"chosenChoice\":0");
    }

    @Test
    void answerComesFromTheAiAndOnlyTheAiIsCalled() throws Exception {
        when(gemini.isConfigured()).thenReturn(true);
        when(gemini.requestGemini(anyString())).thenReturn("{\"answer\":\"Giải thích\"}");

        assertThat(tutor.ask(request())).isEqualTo(new TutorAnswer("Giải thích"));

        ArgumentCaptor<String> sent = ArgumentCaptor.forClass(String.class);
        verify(gemini).requestGemini(sent.capture());
        assertThat(sent.getValue()).contains("ことにした");
        // No repository or other collaborator exists to store the conversation: the service has only these two fields.
        assertThat(JlptTutorService.class.getDeclaredFields()).hasSize(2);
    }

    @Test
    void unconfiguredAiIsReportedNotFaked() {
        when(gemini.isConfigured()).thenReturn(false);
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> tutor.ask(request()))
                .hasMessageContaining("503");
        verifyNoMoreInteractions(ignoreStubs(gemini));
    }
}
