package com.vocabpet.backend.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Where a saved note came from. Exams are static app data, so only a reference (plus filter fields) is kept. */
@Embeddable
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class JlptSource {

    @Column(name = "exam_id", nullable = false, length = 64)
    private String examId;

    /** "section:group:number", the app's question key. */
    @Column(name = "question_key", nullable = false, length = 32)
    private String questionKey;

    /** The attempt the note was taken in; lets the notebook open that review again. */
    @Column(name = "attempt_id", length = 64)
    private String attemptId;

    @Column(nullable = false, length = 16)
    private String section;

    @Column(name = "jlpt_level", nullable = false, length = 2)
    private String level;

    @Column(name = "exam_year", nullable = false)
    private int examYear;

    @Column(name = "exam_month", nullable = false)
    private int examMonth;
}
