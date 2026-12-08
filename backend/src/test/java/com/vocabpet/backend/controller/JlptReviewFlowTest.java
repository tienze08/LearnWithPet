package com.vocabpet.backend.controller;

import com.vocabpet.backend.entity.Deck;
import com.vocabpet.backend.entity.User;
import com.vocabpet.backend.entity.Vocabulary;
import com.vocabpet.backend.entity.enums.Difficulty;
import com.vocabpet.backend.entity.enums.PartOfSpeech;
import com.vocabpet.backend.entity.enums.Role;
import com.vocabpet.backend.repository.DeckRepository;
import com.vocabpet.backend.repository.UserRepository;
import com.vocabpet.backend.repository.VocabularyRepository;
import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.annotation.Transactional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** JLPT review notes: words become flashcards, grammar notes are plain notes, everything is per user. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
@WithMockUser(username = "jlpt-a@example.com")
class JlptReviewFlowTest {

    private static final String BASE = "/api/japanese/jlpt-review";

    @Autowired private MockMvc mockMvc;
    @Autowired private UserRepository userRepository;
    @Autowired private DeckRepository deckRepository;
    @Autowired private VocabularyRepository vocabularyRepository;

    private User a;

    @BeforeEach
    void setUp() {
        a = newUser("jlpt-a@example.com");
        newUser("jlpt-b@example.com");
    }

    private User newUser(String email) {
        return userRepository.findByEmail(email).orElseGet(() -> userRepository.save(
                User.builder().email(email).password("x").role(Role.USER).name("T").build()));
    }

    private static String source(String examId, String key, String level, String section) {
        return """
                {"examId":"%s","questionKey":"%s","attemptId":"att1","section":"%s","level":"%s","examYear":2024,"examMonth":7}"""
                .formatted(examId, key, section, level);
    }

    private static String vocab(String src, String word, String extra) {
        return """
                {"source":%s,"word":"%s","reading":"えんき","hanViet":"Diên kỳ","meaning":"Hoãn lại","partOfSpeech":"NOUN",
                "example":"会議を延期する。","exampleMeaning":"Hoãn cuộc họp."%s}""".formatted(src, word, extra);
    }

    private static String grammar(String src, String pattern) {
        return """
                {"source":%s,"pattern":"%s","meaning":"Quyết định làm gì","usage":"V辞書形 + ことにする"}""".formatted(src, pattern);
    }

    private MockHttpServletRequestBuilder json(MockHttpServletRequestBuilder b, String body) {
        return b.contentType(MediaType.APPLICATION_JSON).content(body);
    }

    @Test
    void newWordBecomesFlashcardInJlptDeckAndRepeatSaveIsIdempotent() throws Exception {
        String src = source("n3-2024-07", "reading:4:23", "N3", "reading");
        mockMvc.perform(json(post(BASE + "/vocabulary"), vocab(src, "延期", "")))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.linked").value(false))
                .andExpect(jsonPath("$.note.deckName").value("JLPT N3"));
        mockMvc.perform(json(post(BASE + "/vocabulary"), vocab(src, "延期", "")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.created").value(false));

        Deck deck = deckRepository.findFirstByUserAndName(a, "JLPT N3").orElseThrow();
        assertThat(vocabularyRepository.findByDeckId(deck.getId())).hasSize(1)
                .allSatisfy(v -> {
                    assertThat(v.getMeaning()).isEqualTo("Hoãn lại");
                    assertThat(v.getReading()).isEqualTo("えんき");
                    assertThat(v.getHanViet()).isEqualTo("Diên kỳ");
                });
        // The deck API shows the saved reading, so the card displays it.
        mockMvc.perform(get("/api/decks/" + deck.getId() + "/vocabularies"))
                .andExpect(jsonPath("$[0].kana").value("えんき"))
                .andExpect(jsonPath("$[0].hanViet").value("Diên kỳ"));
    }

    @Test
    void catalogWordIsLinkedAndTheLearnersPartOfSpeechIsKeptWhenTheCatalogHasNone() throws Exception {
        String body = """
                {"source":%s,"word":"学生","reading":"がくせい","meaning":"học sinh","partOfSpeech":"ADJECTIVE"}"""
                .formatted(source("n3-2024-07", "vocab:1:1", "N3", "vocab"));
        mockMvc.perform(json(post(BASE + "/vocabulary"), body)).andExpect(status().isCreated());
        Vocabulary card = vocabularyRepository.findByDeckUserId(a.getId()).get(0);
        assertThat(card.getTangoVocabulary()).isNotNull();
        assertThat(card.getPartOfSpeech()).isEqualTo(PartOfSpeech.ADJECTIVE);
    }

    @Test
    void sameWordFromAnotherQuestionLinksTheExistingCard() throws Exception {
        mockMvc.perform(json(post(BASE + "/vocabulary"),
                vocab(source("n3-2024-07", "reading:4:23", "N3", "reading"), "延期", "")))
                .andExpect(status().isCreated());
        mockMvc.perform(json(post(BASE + "/vocabulary"),
                vocab(source("n2-2023-12", "vocab:1:5", "N2", "vocab"), "延期", "")))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.linked").value(true));

        assertThat(vocabularyRepository.findByDeckUserId(a.getId())).hasSize(1);
        mockMvc.perform(get(BASE + "/notebook"))
                .andExpect(jsonPath("$.vocabulary.length()").value(2));
    }

    @Test
    void linksAnExistingFlashcardEvenWhenSpelledDifferently() throws Exception {
        Deck own = deckRepository.save(Deck.builder().name("Mine").emoji("x").color("g").user(a).build());
        Vocabulary card = vocabularyRepository.save(Vocabulary.builder().word("先延ばし").meaning("m")
                .difficulty(Difficulty.EASY).partOfSpeech(PartOfSpeech.NOUN).deck(own).build());
        String src = source("n3-2024-07", "reading:4:23", "N3", "reading");
        mockMvc.perform(json(post(BASE + "/vocabulary"), vocab(src, "延期", ",\"linkVocabularyId\":" + card.getId())))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.linked").value(true))
                .andExpect(jsonPath("$.note.vocabularyId").value(card.getId().intValue()));
        assertThat(vocabularyRepository.findByDeckUserId(a.getId())).hasSize(1);
    }

    @Test
    void cannotLinkSomeoneElsesFlashcard() throws Exception {
        User b = newUser("jlpt-b@example.com");
        Deck theirs = deckRepository.save(Deck.builder().name("B").emoji("x").color("g").user(b).build());
        Vocabulary card = vocabularyRepository.save(Vocabulary.builder().word("他").meaning("m")
                .difficulty(Difficulty.EASY).partOfSpeech(PartOfSpeech.NOUN).deck(theirs).build());
        mockMvc.perform(json(post(BASE + "/vocabulary"), vocab(source("e", "vocab:1:1", "N3", "vocab"), "延期",
                ",\"linkVocabularyId\":" + card.getId())))
                .andExpect(status().isNotFound());
    }

    @Test
    void grammarNotesCanBeAddedEditedAndDeleted() throws Exception {
        String src = source("n3-2024-07", "reading:4:23", "N3", "reading");
        String created = mockMvc.perform(json(post(BASE + "/grammar"), grammar(src, "〜ことにする")))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        mockMvc.perform(json(post(BASE + "/grammar"), grammar(src, "〜ことになる"))).andExpect(status().isCreated());
        int id = JsonPath.read(created, "$.id");

        mockMvc.perform(json(put(BASE + "/grammar/" + id), grammar(src, "〜ことにしている")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.pattern").value("〜ことにしている"));
        mockMvc.perform(get(BASE + "/question").param("examId", "n3-2024-07").param("questionKey", "reading:4:23"))
                .andExpect(jsonPath("$.grammar.length()").value(2))
                .andExpect(jsonPath("$.vocabulary.length()").value(0));

        mockMvc.perform(delete(BASE + "/grammar/" + id)).andExpect(status().isNoContent());
        mockMvc.perform(get(BASE + "/question").param("examId", "n3-2024-07").param("questionKey", "reading:4:23"))
                .andExpect(jsonPath("$.grammar.length()").value(1));
    }

    @Test
    void notebookFiltersByLevelExamSectionAndSearch() throws Exception {
        mockMvc.perform(json(post(BASE + "/grammar"), grammar(source("n3-2024-07", "grammar:1:1", "N3", "grammar"), "〜ことにする")));
        mockMvc.perform(json(post(BASE + "/grammar"), grammar(source("n2-2023-12", "reading:1:1", "N2", "reading"), "〜わけにはいかない")));
        mockMvc.perform(json(post(BASE + "/vocabulary"), vocab(source("n3-2024-07", "reading:4:23", "N3", "reading"), "延期", "")));

        mockMvc.perform(get(BASE + "/notebook").param("level", "N3"))
                .andExpect(jsonPath("$.grammar.length()").value(1)).andExpect(jsonPath("$.vocabulary.length()").value(1));
        mockMvc.perform(get(BASE + "/notebook").param("examId", "n2-2023-12"))
                .andExpect(jsonPath("$.grammar.length()").value(1)).andExpect(jsonPath("$.vocabulary.length()").value(0));
        mockMvc.perform(get(BASE + "/notebook").param("section", "reading"))
                .andExpect(jsonPath("$.grammar.length()").value(1)).andExpect(jsonPath("$.vocabulary.length()").value(1));
        mockMvc.perform(get(BASE + "/notebook").param("q", "わけ"))
                .andExpect(jsonPath("$.grammar.length()").value(1)).andExpect(jsonPath("$.vocabulary.length()").value(0));
    }

    @Test
    void usersNeverSeeOrChangeEachOthersNotes() throws Exception {
        String src = source("n3-2024-07", "grammar:1:1", "N3", "grammar");
        int id = JsonPath.read(mockMvc.perform(json(post(BASE + "/grammar"), grammar(src, "〜ことにする")))
                .andReturn().getResponse().getContentAsString(), "$.id");

        mockMvc.perform(get(BASE + "/notebook").with(user("jlpt-b@example.com")))
                .andExpect(jsonPath("$.grammar.length()").value(0));
        mockMvc.perform(json(put(BASE + "/grammar/" + id), grammar(src, "x")).with(user("jlpt-b@example.com")))
                .andExpect(status().isNotFound());
        mockMvc.perform(delete(BASE + "/grammar/" + id).with(user("jlpt-b@example.com")))
                .andExpect(status().isNotFound());
        mockMvc.perform(get(BASE + "/notebook")).andExpect(jsonPath("$.grammar.length()").value(1));
    }

    @Test
    void invalidInputIsRejected() throws Exception {
        mockMvc.perform(json(post(BASE + "/grammar"), grammar(source("e", "bad key", "N3", "vocab"), "p")))
                .andExpect(status().isBadRequest());
        mockMvc.perform(json(post(BASE + "/grammar"), grammar(source("e", "vocab:1:1", "N9", "vocab"), "p")))
                .andExpect(status().isBadRequest());
    }

    @Test
    void tutorReportsUnconfiguredAiInsteadOfFaking() throws Exception {
        mockMvc.perform(json(post(BASE + "/tutor"),
                "{\"question\":\"Vì sao đáp án 1 đúng?\",\"examId\":\"e\",\"choices\":[\"a\",\"b\"],\"correctChoice\":0}"))
                .andExpect(status().isServiceUnavailable());
    }

    @Test
    void analyzeMarksOnlyTheSignedInLearnersFlashcards() throws Exception {
        Deck mine = deckRepository.save(Deck.builder().name("Mine").emoji("x").color("g").user(a).build());
        vocabularyRepository.save(Vocabulary.builder().word("延期").reading("えんき").meaning("Hoãn")
                .difficulty(Difficulty.MEDIUM).partOfSpeech(PartOfSpeech.NOUN).deck(mine).build());
        Deck theirs = deckRepository.save(Deck.builder().name("Theirs").emoji("x").color("g").user(userRepository.findByEmail("jlpt-b@example.com").orElseThrow()).build());
        vocabularyRepository.save(Vocabulary.builder().word("会議").reading("かいぎ").meaning("Họp")
                .difficulty(Difficulty.MEDIUM).partOfSpeech(PartOfSpeech.NOUN).deck(theirs).build());

        mockMvc.perform(post(BASE + "/analyze").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"lines\":[\"会議を延期する\",\"\"]}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.lines.length()").value(2))
                .andExpect(jsonPath("$.lines[0][?(@.surface=='延期')].status").value("SAVED"))
                .andExpect(jsonPath("$.lines[0][?(@.surface=='延期')].card.deckName").value("Mine"))
                .andExpect(jsonPath("$.lines[0][?(@.surface=='延期')].card.srsStatus").value("NEW"))
                // 会議 is only in another learner's deck: it must look unsaved, with no card leaked.
                .andExpect(jsonPath("$.lines[0][?(@.surface=='会議')].status").value("UNSAVED"))
                .andExpect(jsonPath("$.lines[0][?(@.surface=='会議')].card").value(org.hamcrest.Matchers.contains((Object) null)))
                .andExpect(jsonPath("$.lines[1].length()").value(0));
    }

    @Test
    void analyzeRejectsTooManyOrTooLongLines() throws Exception {
        mockMvc.perform(post(BASE + "/analyze").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"lines\":[\"" + "あ".repeat(401) + "\"]}"))
                .andExpect(status().isBadRequest());
        mockMvc.perform(post(BASE + "/analyze").contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isBadRequest());
    }
}
