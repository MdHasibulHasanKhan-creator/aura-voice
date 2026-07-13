document.addEventListener('DOMContentLoaded', () => {
    console.log("Aura Voice App loaded and initialized.");

    // DOM Elements
    const mainCard = document.getElementById('mainCard');
    const compatAlert = document.getElementById('compatAlert');
    const editorView = document.getElementById('editorView');
    const karaokeView = document.getElementById('karaokeView');
    const exitKaraokeBtn = document.getElementById('exitKaraokeBtn');
    const karaokeTextContainer = document.getElementById('karaokeTextContainer');
    
    const textInput = document.getElementById('textInput');
    const clearBtn = document.getElementById('clearBtn');
    const charCount = document.getElementById('charCount');
    const wordCount = document.getElementById('wordCount');
    const readingTime = document.getElementById('readingTime');
    const templateBtns = document.querySelectorAll('.template-btn');
    
    const voiceSelect = document.getElementById('voiceSelect');
    const rateSlider = document.getElementById('rateSlider');
    const rateVal = document.getElementById('rateVal');
    const pitchSlider = document.getElementById('pitchSlider');
    const pitchVal = document.getElementById('pitchVal');
    
    const playBtn = document.getElementById('playBtn');
    const pauseBtn = document.getElementById('pauseBtn');
    const stopBtn = document.getElementById('stopBtn');
    const themeToggleBtn = document.getElementById('themeToggleBtn');

    // Speech Synthesis State
    const synth = window.speechSynthesis;
    let voices = [];
    let currentUtterance = null;
    let words = [];
    let isPaused = false;
    let isPlaying = false;
    let resumeLivenessInterval = null;

    // Theme Toggle Logic
    const currentTheme = localStorage.getItem('theme') || 'dark';
    console.log("Initial theme loaded from localStorage: " + currentTheme);
    if (currentTheme === 'light') {
        document.body.classList.add('light-theme');
    }
    
    themeToggleBtn.addEventListener('click', () => {
        console.log("Theme toggle clicked.");
        document.body.classList.toggle('light-theme');
        const theme = document.body.classList.contains('light-theme') ? 'light' : 'dark';
        localStorage.setItem('theme', theme);
        console.log("Theme updated to: " + theme);
    });

    // Check browser compatibility
    if (!synth) {
        console.error("Speech Synthesis API not supported in this browser.");
        compatAlert.classList.remove('hidden');
        playBtn.disabled = true;
    } else {
        console.log("Speech Synthesis API is supported.");
    }

    // Initialize text stats & setup defaults
    const defaultText = "Hello and welcome to Aura Voice! This is a premium, client-side Text-to-Speech experience designed with smooth transitions, beautiful typography, and live word highlighting. Feel free to customize the voice, speed, and pitch parameters below.";
    textInput.value = defaultText;
    updateStats(defaultText);

    // Populate System Voices
    function populateVoices() {
        if (!synth) return;
        
        voices = synth.getVoices();
        console.log("populateVoices() triggered. Voices loaded: " + voices.length);
        
        // Clear select options except loader
        voiceSelect.innerHTML = '';
        
        if (voices.length === 0) {
            const opt = document.createElement('option');
            opt.textContent = 'No system voices available';
            voiceSelect.appendChild(opt);
            return;
        }

        // Group voices by language
        const grouped = {};
        voices.forEach(voice => {
            const lang = voice.lang;
            if (!grouped[lang]) grouped[lang] = [];
            grouped[lang].push(voice);
        });

        // Sort languages alphabetically
        const sortedLangs = Object.keys(grouped).sort();
        
        sortedLangs.forEach(lang => {
            const optGroup = document.createElement('optgroup');
            optGroup.label = getLanguageName(lang);
            
            grouped[lang].forEach(voice => {
                const option = document.createElement('option');
                option.value = voice.voiceURI;
                option.textContent = `${voice.name} (${voice.localService ? 'Local' : 'Network'})`;
                
                // Set default selections based on standard preference
                if (voice.default || voice.name.includes('Google US English') || voice.name.includes('Microsoft David')) {
                    option.selected = true;
                }
                
                optGroup.appendChild(option);
            });
            
            voiceSelect.appendChild(optGroup);
        });

        // If no default was matched, select first option
        if (!voiceSelect.value && voiceSelect.options.length > 0) {
            voiceSelect.selectedIndex = 0;
        }
        console.log("Voice select dropdown populated. Selected voice URI: " + voiceSelect.value);
    }

    // Helper to format ISO language codes to readable strings
    function getLanguageName(code) {
        try {
            const displayNames = new Intl.DisplayNames(['en'], { type: 'language' });
            return displayNames.of(code) || code;
        } catch (e) {
            return code;
        }
    }

    // ---------------------------------------------------------------------------
    // Hybrid Voice Loading: works on Desktop Chrome, Android Chrome, iOS Safari
    // iOS Safari doesn't fire onvoiceschanged reliably, so we poll + fallback.
    // ---------------------------------------------------------------------------
    function populateVoicesAndSelect() {
        populateVoices();

        // iOS Safari: voices may be available immediately without event firing
        // Schedule extra attempts with increasing delay as a safety net
        const retryDelays = [100, 300, 700, 1500];
        retryDelays.forEach(delay => {
            setTimeout(() => {
                if (voiceSelect.options.length <= 1) {
                    populateVoices();
                }
            }, delay);
        });
    }

    // Fire immediately for browsers where voices are synchronously available
    populateVoicesAndSelect();

    // Hook event for browsers that load voices asynchronously (Android Chrome, Desktop Chrome)
    if (synth) {
        synth.onvoiceschanged = populateVoices;
    }

    // Stats calculations
    function updateStats(text) {
        const characters = text.length;
        // Match words counting unicode characters
        const wordsMatch = text.trim().match(/[\p{L}\p{N}']+/gu);
        const wordCnt = wordsMatch ? wordsMatch.length : 0;
        
        // Average speaking rate: 150 WPM
        const totalSeconds = Math.round((wordCnt / 150) * 60);
        const minutes = Math.floor(totalSeconds / 60);
        const seconds = totalSeconds % 60;
        
        charCount.textContent = characters.toLocaleString();
        wordCount.textContent = wordCnt.toLocaleString();
        readingTime.textContent = `${minutes}m ${seconds}s`;
    }

    // Text input event listener
    textInput.addEventListener('input', (e) => {
        updateStats(e.target.value);
    });

    // Clear textarea
    clearBtn.addEventListener('click', () => {
        console.log("Clear button clicked.");
        textInput.value = '';
        textInput.focus();
        updateStats('');
    });

    // Quick templates insertion
    templateBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const text = btn.getAttribute('data-text');
            console.log("Template clicked: " + btn.textContent);
            textInput.value = text;
            updateStats(text);
            
            // Add a brief subtle bounce animation to textarea
            textInput.classList.add('shake');
            setTimeout(() => textInput.classList.remove('shake'), 400);
        });
    });

    // Slider range dynamic labels
    rateSlider.addEventListener('input', (e) => {
        rateVal.textContent = `${parseFloat(e.target.value).toFixed(1)}x`;
        handleLiveParamChange();
    });

    pitchSlider.addEventListener('input', (e) => {
        pitchVal.textContent = parseFloat(e.target.value).toFixed(1);
        handleLiveParamChange();
    });

    voiceSelect.addEventListener('change', () => {
        console.log("Voice changed to: " + voiceSelect.value);
        handleLiveParamChange();
    });

    // Debounced live parameter update
    let paramChangeTimeout = null;
    function handleLiveParamChange() {
        if (!isPlaying) return;
        
        console.log("Live parameter change detected. Debouncing restart...");
        clearTimeout(paramChangeTimeout);
        paramChangeTimeout = setTimeout(() => {
            console.log("Restarting speech with new parameters...");
            const text = textInput.value;
            stopSpeech(false); // Stop but don't exit karaoke view
            speakText(text);
        }, 350);
    }

    // Escape helper for HTML tags inside text
    function escapeHtml(text) {
        const map = {
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#039;'
        };
        return text.replace(/[&<>"']/g, m => map[m]);
    }

    // Tokenize text into words with index mappings
    function tokenizeText(text) {
        words = [];
        const wordRegex = /[\p{L}\p{N}']+/gu;
        let match;
        
        while ((match = wordRegex.exec(text)) !== null) {
            words.push({
                word: match[0],
                start: match.index,
                end: match.index + match[0].length
            });
        }
        console.log("Tokenization complete. Total words parsed: " + words.length);
        
        // Reconstruct the markup for the karaoke text
        let html = '';
        let lastIndex = 0;
        
        words.forEach((w, index) => {
            // Preceding non-word character segment (spaces, punctuation)
            html += escapeHtml(text.slice(lastIndex, w.start));
            
            // Span-wrapped word
            html += `<span class="word-token" id="word-${index}" data-start="${w.start}" data-end="${w.end}">${escapeHtml(w.word)}</span>`;
            lastIndex = w.end;
        });
        
        // Remaining trailing characters
        html += escapeHtml(text.slice(lastIndex));
        
        karaokeTextContainer.innerHTML = html;
    }

    // Highlight current spoken word
    function highlightWord(charIndex) {
        if (words.length === 0) return;
        
        const activeIndex = words.findIndex(w => charIndex >= w.start && charIndex < w.end);
        
        if (activeIndex !== -1) {
            const tokens = karaokeTextContainer.querySelectorAll('.word-token');
            tokens.forEach((token, idx) => {
                if (idx === activeIndex) {
                    token.classList.add('active');
                    token.classList.remove('spoken');
                    
                    // Smooth scroll the current line/word into container center
                    token.scrollIntoView({
                        behavior: 'smooth',
                        block: 'center'
                    });
                } else if (idx < activeIndex) {
                    token.classList.remove('active');
                    token.classList.add('spoken');
                } else {
                    token.classList.remove('active', 'spoken');
                }
            });
        }
    }

    // Setup speech synthesis engine
    function speakText(text) {
        console.log("speakText() called. Preparing synthesis...");
        if (!text.trim()) {
            console.warn("Speech requested but text input is empty.");
            // Textarea error feedback (shake)
            textInput.classList.add('shake');
            setTimeout(() => textInput.classList.remove('shake'), 400);
            textInput.focus();
            return;
        }

        // 1. Setup speech parameters
        const utterance = new SpeechSynthesisUtterance(text);
        
        // Selected voice
        const selectedVoiceUri = voiceSelect.value;
        if (selectedVoiceUri) {
            const voiceObj = voices.find(v => v.voiceURI === selectedVoiceUri);
            if (voiceObj) {
                utterance.voice = voiceObj;
                console.log("Using voice: " + voiceObj.name);
            }
        }
        
        // Rate & pitch
        utterance.rate = parseFloat(rateSlider.value);
        utterance.pitch = parseFloat(pitchSlider.value);
        console.log("Speech speed (rate): " + utterance.rate + ", Pitch: " + utterance.pitch);

        // MOBILE MEMORY RESET: Cancel any queued or frozen speech before starting fresh.
        // This prevents Android Chrome from freezing when Play is tapped multiple times.
        synth.cancel();
        // Small delay after cancel to let the engine reset, especially on Android
        // (Safari and some Android engines need a tick before accept()ing a new utterance)
        void synth.getVoices(); // Wake the engine on some Android versions

        // 2. Tokenize text for Karaoke Mode
        tokenizeText(text);

        // 3. Bind Utterance Lifecycle Events
        utterance.onstart = () => {
            console.log("Speech Utterance onstart fired.");
            isPlaying = true;
            isPaused = false;
            mainCard.classList.add('is-playing-mode');
            mainCard.classList.remove('is-paused');
            
            // Switch views
            editorView.classList.add('hidden');
            karaokeView.classList.remove('hidden');
            
            // Enable controls
            playBtn.disabled = true;
            pauseBtn.disabled = false;
            stopBtn.disabled = false;

            // Chrome bug fix: trigger liveness resume every 10 seconds to prevent auto-pause timeouts
            clearInterval(resumeLivenessInterval);
            resumeLivenessInterval = setInterval(() => {
                if (synth.speaking && !synth.paused) {
                    console.log("Executing liveness resume check...");
                    synth.resume();
                }
            }, 10000);
        };

        utterance.onend = () => {
            console.log("Speech Utterance onend fired.");
            clearInterval(resumeLivenessInterval);
            resetUiToEditor();
        };

        utterance.onerror = (e) => {
            console.error("Speech Utterance onerror event: ", e);
            clearInterval(resumeLivenessInterval);
            if (e.error !== 'interrupted') {
                resetUiToEditor();
            }
        };

        utterance.onboundary = (event) => {
            if (event.name === 'word') {
                highlightWord(event.charIndex);
            }
        };

        // Save current reference
        currentUtterance = utterance;

        // 4. MOBILE: Defer speak() via requestAnimationFrame to ensure it fires
        //    synchronously inside the user gesture stack on iOS/Android.
        //    This satisfies the browser's "trusted user gesture" audio policy.
        requestAnimationFrame(() => {
            console.log("Calling window.speechSynthesis.speak() via rAF for mobile safety...");
            synth.speak(utterance);
        });
    }

    // Pause current audio
    function pauseSpeech() {
        console.log("pauseSpeech() called.");
        if (synth.speaking && !synth.paused) {
            synth.pause();
            isPaused = true;
            mainCard.classList.add('is-paused');
            
            // Toggle play/pause buttons
            playBtn.disabled = false;
            pauseBtn.disabled = true;
            console.log("Speech synthesis paused.");
        }
    }

    // Resume paused speech
    function resumeSpeech() {
        console.log("resumeSpeech() called.");
        if (synth.speaking && synth.paused) {
            synth.resume();
            isPaused = false;
            mainCard.classList.remove('is-paused');
            
            // Toggle buttons
            playBtn.disabled = true;
            pauseBtn.disabled = false;
            console.log("Speech synthesis resumed.");
        }
    }

    // Stop speaking and clear states
    function stopSpeech(exitKaraoke = true) {
        console.log("stopSpeech() called. ExitKaraoke view: " + exitKaraoke);
        clearInterval(resumeLivenessInterval);
        synth.cancel();
        isPlaying = false;
        isPaused = false;
        currentUtterance = null;
        
        mainCard.classList.remove('is-playing-mode');
        mainCard.classList.remove('is-paused');
        
        if (exitKaraoke) {
            resetUiToEditor();
        }
    }

    // Reset layout to normal editing state
    function resetUiToEditor() {
        console.log("resetUiToEditor() triggered.");
        isPlaying = false;
        isPaused = false;
        mainCard.classList.remove('is-playing-mode');
        mainCard.classList.remove('is-paused');
        
        editorView.classList.remove('hidden');
        karaokeView.classList.add('hidden');
        
        // Reset controls
        playBtn.disabled = false;
        pauseBtn.disabled = true;
        stopBtn.disabled = true;
        
        karaokeTextContainer.innerHTML = '';
    }

    // Playback Click Bindings
    playBtn.addEventListener('click', () => {
        console.log("Play action button clicked. isPaused state: " + isPaused);
        if (isPaused) {
            resumeSpeech();
        } else {
            speakText(textInput.value);
        }
    });

    pauseBtn.addEventListener('click', () => {
        pauseSpeech();
    });

    stopBtn.addEventListener('click', () => {
        stopSpeech(true);
    });

    // Exit reading mode button in Karaoke panel
    exitKaraokeBtn.addEventListener('click', () => {
        console.log("Exit Karaoke button clicked.");
        stopSpeech(true);
    });

    // ---------------------------------------------------------------------------
    // MOBILE TOUCH SUPPORT
    // iOS and Android require audio to be triggered inside a synchronous
    // user-gesture handler. We add touchend listeners that preventDefault to
    // stop the ghost 300ms click delay and fire the same actions immediately.
    // ---------------------------------------------------------------------------
    function addTouchListener(element, handler) {
        element.addEventListener('touchend', (e) => {
            e.preventDefault(); // Block ghost click that follows touchend
            handler();
        }, { passive: false });
    }

    addTouchListener(playBtn, () => {
        if (isPaused) {
            resumeSpeech();
        } else {
            speakText(textInput.value);
        }
    });

    addTouchListener(pauseBtn, pauseSpeech);
    addTouchListener(stopBtn, () => stopSpeech(true));
    addTouchListener(exitKaraokeBtn, () => {
        console.log("Exit Karaoke touch triggered.");
        stopSpeech(true);
    });
});

