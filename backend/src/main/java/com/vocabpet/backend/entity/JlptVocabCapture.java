package com.vocabpet.backend.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;

/** A word met in an exam question. The flashcard (and its SRS schedule) is the linked {@link Vocabulary}. */
@Entity
@Table(name = "jlpt_vocab_captures", uniqueConstraints =
        @UniqueConstraint(columnNames = {"user_id", "vocabulary_id", "exam_id", "question_key"}))
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class JlptVocabCapture {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "vocabulary_id", nullable = false)
    private Vocabulary vocabulary;

    @Embedded
    private JlptSource source;

    @Column(length = 100)
    private String reading;

    @Column(name = "han_viet", length = 100)
    private String hanViet;

    @Column(length = 1000)
    private String example;

    @Column(name = "example_meaning", length = 1000)
    private String exampleMeaning;

    @Column(length = 2000)
    private String note;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;
}
