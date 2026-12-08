package com.vocabpet.backend.entity;

import jakarta.persistence.*;
import lombok.*;

import java.util.ArrayList;
import java.util.List;

import com.vocabpet.backend.entity.enums.Difficulty;
import com.vocabpet.backend.entity.enums.PartOfSpeech;

@Entity
@Table(name = "vocabularies")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Vocabulary {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String word;

    @Column(columnDefinition = "TEXT")
    private String meaning;

    @Column(columnDefinition = "TEXT")
    private String example;

    @Enumerated(EnumType.STRING)
    private Difficulty difficulty;

    @Enumerated(EnumType.STRING)
    private PartOfSpeech partOfSpeech;

    /** Optional link to the canonical Tango word; null when the deck word has no unambiguous match. */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "tango_vocabulary_id")
    private TangoVocabulary tangoVocabulary;

    /** Kana reading for cards that are not linked to a Tango word (e.g. saved from an exam); null otherwise. */
    @Column(length = 100)
    private String reading;

    /** Sino-Vietnamese reading, shown on the card. Null when unknown. */
    @Column(name = "han_viet", length = 100)
    private String hanViet;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "deck_id", nullable = false)
    private Deck deck;

    @Builder.Default
    @OneToMany(mappedBy = "vocabulary", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<UserVocabularyProgress> progresses = new ArrayList<>();
}