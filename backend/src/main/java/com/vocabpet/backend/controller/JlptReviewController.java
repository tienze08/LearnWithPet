package com.vocabpet.backend.controller;

import com.vocabpet.backend.dto.JlptReviewRe.JlptReview.*;
import com.vocabpet.backend.service.JlptReadingService;
import com.vocabpet.backend.service.JlptReviewService;
import com.vocabpet.backend.service.JlptTutorService;
import com.vocabpet.backend.service.JlptWordAiService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/japanese/jlpt-review")
@RequiredArgsConstructor
public class JlptReviewController {

    private final JlptReviewService service;
    private final JlptTutorService tutor;
    private final JlptWordAiService wordAi;
    private final JlptReadingService reading;

    /** 201 when a note was created, 200 when this word was already saved from this question. */
    @PostMapping("/vocabulary")
    public ResponseEntity<VocabSaved> saveVocabulary(@Valid @RequestBody VocabRequest request) {
        VocabSaved saved = service.saveVocabulary(request);
        return ResponseEntity.status(saved.created() ? HttpStatus.CREATED : HttpStatus.OK).body(saved);
    }

    @DeleteMapping("/vocabulary/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteVocabulary(@PathVariable Long id) {
        service.deleteCapture(id);
    }

    @PostMapping("/grammar")
    @ResponseStatus(HttpStatus.CREATED)
    public GrammarNote saveGrammar(@Valid @RequestBody GrammarRequest request) {
        return service.saveGrammar(request);
    }

    @PutMapping("/grammar/{id}")
    public GrammarNote updateGrammar(@PathVariable Long id, @Valid @RequestBody GrammarRequest request) {
        return service.updateGrammar(id, request);
    }

    @DeleteMapping("/grammar/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteGrammar(@PathVariable Long id) {
        service.deleteGrammar(id);
    }

    @GetMapping("/question")
    public QuestionNotes question(@RequestParam String examId, @RequestParam String questionKey) {
        return service.forQuestion(examId, questionKey);
    }

    @GetMapping("/notebook")
    public QuestionNotes notebook(
            @RequestParam(required = false) String level, @RequestParam(required = false) String examId,
            @RequestParam(required = false) String section, @RequestParam(required = false) String q) {
        return service.notebook(level, examId, section, q);
    }

    @PostMapping("/tutor")
    public TutorAnswer tutor(@Valid @RequestBody TutorRequest request) {
        return tutor.ask(request);
    }

    /** Reads the Japanese text in a cropped image. The image and the text are not stored. */
    @PostMapping("/ocr")
    public OcrResult ocr(@Valid @RequestBody OcrRequest request) {
        return wordAi.readText(request);
    }

    /** AI suggestion for a word the library does not have. Not stored. */
    @PostMapping("/define")
    public Definition define(@Valid @RequestBody DefineRequest request) {
        return wordAi.define(request);
    }

    /** Reads a whole page image in one request: text lines with their boxes. Not stored. */
    @PostMapping("/page-ocr")
    public PageText pageOcr(@Valid @RequestBody OcrRequest request) {
        return reading.readPage(request);
    }

    /** Splits lines into words and marks which ones are the learner's flashcards. One batch of queries. */
    @PostMapping("/analyze")
    public PageAnalysis analyze(@Valid @RequestBody AnalyzeRequest request) {
        return reading.analyze(request);
    }
}
