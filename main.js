// main.js - Logic for Surprise Page

document.addEventListener('DOMContentLoaded', () => {
    // Elements
    const questionText = document.getElementById('questionText');
    const answerInput = document.getElementById('answerInput');
    const unlockBtn = document.getElementById('unlockBtn');
    const message = document.getElementById('message');
    const questionArea = document.getElementById('questionArea');
    const linkArea = document.getElementById('linkArea');
    const secretAnchor = document.getElementById('secretAnchor');
    const resetBtn = document.getElementById('resetBtn');

    const MAX_PAYLOAD_LENGTH = 8192;
    const MAX_TEXT_LENGTH = 500;
    const MAX_URL_LENGTH = 2048;
    const SUBMIT_COOLDOWN_MS = 3000;
    let isSubmitting = false;
    let lastSubmitTime = 0;

    // Validate external destination URLs to prevent javascript:/data: XSS
    const isSafeHttpUrl = (value) => {
        if (typeof value !== 'string' || value.length === 0 || value.length > MAX_URL_LENGTH) {
            return false;
        }
        try {
            const parsed = new URL(value);
            return parsed.protocol === 'https:' || parsed.protocol === 'http:';
        } catch {
            return false;
        }
    };

    // Validate Formspree form IDs to prevent path/query injection
    const isValidFormspreeId = (value) => {
        return typeof value === 'string' && /^[A-Za-z0-9_-]{4,32}$/.test(value);
    };

    // Decode UTF-8 safe Base64 payloads
    const decodePayload = (encoded) => {
        if (typeof encoded !== 'string' || encoded.length === 0 || encoded.length > MAX_PAYLOAD_LENGTH) {
            throw new Error('Payload size out of bounds');
        }
        const binary = atob(encoded);
        const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
        const jsonStr = new TextDecoder().decode(bytes);
        return JSON.parse(jsonStr);
    };

    // Load configuration from URL or fallback to default template
    const getConfig = () => {
        const urlParams = new URLSearchParams(window.location.search);
        const encodedData = urlParams.get('s');

        if (encodedData) {
            try {
                const decoded = decodePayload(encodedData);
                if (
                    decoded &&
                    typeof decoded === 'object' &&
                    !Array.isArray(decoded) &&
                    typeof decoded.q === 'string' &&
                    decoded.q.trim().length > 0 &&
                    isSafeHttpUrl(decoded.l)
                ) {
                    const cleanEmail = typeof decoded.e === 'string' ? decoded.e.trim() : '';
                    return {
                        question: decoded.q.trim().slice(0, MAX_TEXT_LENGTH),
                        email: isValidFormspreeId(cleanEmail) ? cleanEmail : '',
                        link: decoded.l.trim(),
                        isDefault: false
                    };
                }
            } catch {
                // Ignore malformed payloads and fall back safely
            }
        }

        // Default public template for general visitors
        return {
            question: "Welcome! Would you like to create a custom surprise link for a friend?",
            email: "",
            link: "admin.html",
            isDefault: true
        };
    };

    const config = getConfig();

    // Initialize UI
    questionText.textContent = config.question;
    secretAnchor.href = config.link;
    if (config.isDefault) {
        secretAnchor.textContent = "✨ Create Your Surprise Link!";
        secretAnchor.removeAttribute('target');
        secretAnchor.removeAttribute('rel');
    } else {
        secretAnchor.setAttribute('target', '_blank');
        secretAnchor.setAttribute('rel', 'noopener noreferrer');
    }

    // Functions
    const checkAnswer = () => {
        if (isSubmitting) {
            return;
        }

        const userAnswer = answerInput.value.trim();

        if (userAnswer === "") {
            showMessage("Please type something first! 😅", "error");
            return;
        }

        if (userAnswer.length > MAX_TEXT_LENGTH) {
            showMessage(`Please keep your answer under ${MAX_TEXT_LENGTH} characters.`, "error");
            return;
        }

        // Send answer to dev if valid Form ID is provided
        if (config.email !== "") {
            const now = Date.now();
            if (now - lastSubmitTime < SUBMIT_COOLDOWN_MS) {
                showMessage("Please wait a moment before trying again.", "error");
                return;
            }
            submitAnswer(userAnswer);
        } else {
            revealSurprise();
        }
    };

    const submitAnswer = (ans) => {
        isSubmitting = true;
        lastSubmitTime = Date.now();
        unlockBtn.disabled = true;
        unlockBtn.textContent = "Revealing...";

        const formData = new FormData();
        formData.append('question', config.question);
        formData.append('answer', ans);

        fetch(`https://formspree.io/f/${encodeURIComponent(config.email)}`, {
            method: 'POST',
            body: formData,
            headers: { 'Accept': 'application/json' },
            referrerPolicy: 'no-referrer'
        })
            .then((res) => {
                if (!res.ok) {
                    throw new Error(`HTTP ${res.status}`);
                }
                revealSurprise();
            })
            .catch(() => {
                // Allow retry or still reveal without leaking internal error details
                unlockBtn.disabled = false;
                unlockBtn.textContent = "Unlock Surprise";
                showMessage("Could not send response, but unlocking your surprise...", "error");
                setTimeout(() => revealSurprise(), 800);
            })
            .finally(() => {
                isSubmitting = false;
            });
    };

    const revealSurprise = () => {
        questionArea.style.opacity = '0';
        questionArea.style.transform = 'translateY(-10px)';

        setTimeout(() => {
            questionArea.classList.add('hidden');
            linkArea.classList.remove('hidden');
            message.innerText = "";

            // Celebration Burst
            for (let i = 0; i < 40; i++) {
                setTimeout(() => createParticle(true), i * 50);
            }
        }, 300);
    };

    const showMessage = (text, type) => {
        message.innerText = text;
        message.className = `message ${type}`;

        if (type === 'error') {
            document.getElementById('surpriseCard').animate([
                { transform: 'translateX(0)' },
                { transform: 'translateX(-5px)' },
                { transform: 'translateX(5px)' },
                { transform: 'translateX(0)' }
            ], { duration: 200, iterations: 2 });
        }
    };

    const resetPage = () => {
        linkArea.classList.add('hidden');
        questionArea.classList.remove('hidden');
        questionArea.style.opacity = '1';
        questionArea.style.transform = 'translateY(0)';
        answerInput.value = "";
        message.innerText = "";
        unlockBtn.disabled = false;
        unlockBtn.innerText = "Unlock Surprise";
    };

    // Event Listeners
    unlockBtn.addEventListener('click', checkAnswer);

    answerInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            checkAnswer();
        }
    });

    resetBtn.addEventListener('click', resetPage);

    const createParticle = (burst = false) => {
        const particles = ['0', '1', '{', '}', '<', '>', '/', ';', '*', '$', '#', '!'];
        const particle = document.createElement('div');
        particle.className = 'particle';
        particle.innerText = particles[Math.floor(Math.random() * particles.length)];

        const startX = Math.random() * window.innerWidth;
        const duration = burst ? (Math.random() * 2 + 1) : (Math.random() * 5 + 5); 
        const size = burst ? (Math.random() * 15 + 10) : (Math.random() * 12 + 8);

        particle.style.left = startX + 'px';
        particle.style.fontSize = size + 'px';
        particle.style.animationDuration = duration + 's';
        particle.style.opacity = Math.random() * 0.4 + 0.1;

        if (burst) {
            particle.style.top = (Math.random() * 50 + 20) + '%'; 
            particle.style.color = '#fff';
            particle.style.opacity = '1';
            particle.style.filter = 'blur(1px)';
            particle.style.zIndex = '100';
        }

        document.body.appendChild(particle);

        setTimeout(() => {
            particle.remove();
        }, duration * 1000);
    };

    // Continuous slow background falling
    setInterval(() => createParticle(false), 200);

    // Initial message
    showMessage("Accessing NFS interface...", "success");

});
