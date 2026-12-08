package com.vocabpet.backend.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;

/** A grammar note taken from an exam question. A note only; it has no SRS schedule. */
@Entity
@Table(name = "jlpt_grammar_notes")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class JlptGrammarNote {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    /** Id of the point in the app's grammar library, when the note was linked to one. */
    @Column(name = "grammar_id", length = 64)
    private String grammarId;

    @Column(nullable = false, length = 200)
    private String pattern;

    @Column(length = 500)
    private String meaning;

    @Column(name = "usage_text", length = 2000)
    private String usage;

    @Column(length = 1000)
    private String example;

    @Column(name = "example_meaning", length = 1000)
    private String exampleMeaning;

    @Column(length = 2000)
    private String note;

    @Embedded
    private JlptSource source;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
}
