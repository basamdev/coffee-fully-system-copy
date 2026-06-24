(function () {
    'use strict';

    var audioContext = null;
    var soundEnabled = true;
    var playedSounds = {};

    function initAudio() {
        if (audioContext) return;
        try {
            audioContext = new (window.AudioContext || window.webkitAudioContext)();
        } catch (e) {
            console.warn('Web Audio API not supported');
        }
    }

    function playSound(type) {
        if (!soundEnabled || !audioContext) return;

        var now = Date.now();
        var soundKey = type + '_' + Math.floor(now / 1000);
        if (playedSounds[soundKey]) return;
        playedSounds[soundKey] = true;

        setTimeout(function() { delete playedSounds[soundKey]; }, 1000);

        try {
            var oscillator = audioContext.createOscillator();
            var gainNode = audioContext.createGain();
            oscillator.connect(gainNode);
            gainNode.connect(audioContext.destination);

            var frequencies, duration;
            switch (type) {
                case 'new_order':
                    frequencies = [523.25, 659.25, 784.0];
                    duration = 0.3;
                    break;
                case 'additional_items':
                    frequencies = [349.23, 440.0, 523.25];
                    duration = 0.25;
                    break;
                case 'prepare':
                    frequencies = [440.0, 523.25];
                    duration = 0.2;
                    break;
                case 'ready':
                    frequencies = [523.25, 659.25, 784.0, 1046.5];
                    duration = 0.3;
                    break;
                case 'bill_request':
                    frequencies = [349.23, 523.25, 698.46];
                    duration = 0.4;
                    break;
                case 'bill_ready':
                    frequencies = [392.0, 523.25, 659.25, 784.0];
                    duration = 0.5;
                    break;
                case 'payment_pending':
                    frequencies = [293.66, 369.99, 440.0, 587.33];
                    duration = 0.5;
                    break;
                default:
                    frequencies = [440.0];
                    duration = 0.1;
            }

            var startTime = audioContext.currentTime;
            gainNode.gain.setValueAtTime(0.15, startTime);
            gainNode.gain.setValueAtTime(0, startTime + duration);

            for (var i = 0; i < frequencies.length; i++) {
                var freqTime = startTime + (i * duration / frequencies.length);
                oscillator.frequency.setValueAtTime(frequencies[i], freqTime);
            }

            oscillator.start(startTime);
            oscillator.stop(startTime + duration);

            // Vibrate for new_order (kitchen), ready (captain), bill_request (admin), bill_ready (captain), payment_pending
            if ((type === 'new_order' || type === 'ready' || type === 'bill_request' || type === 'bill_ready' || type === 'payment_pending') && navigator.vibrate) {
                navigator.vibrate([200, 100, 200]);
            }
        } catch (e) {
            console.warn('Sound playback failed:', e.message);
        }
    }

    function toggleSound(enabled) {
        soundEnabled = enabled !== false;
    }

    function clearPlayedSounds() {
        playedSounds = {};
    }

    window.POS_SOUND = {
        init: initAudio,
        play: playSound,
        playNotification: function() {
            playSound('bill_request');
        },
        toggle: toggleSound,
        clearPlayed: clearPlayedSounds,
        SOUND_TYPES: {
            NEW_ORDER: 'new_order',
            ADDITIONAL_ITEMS: 'additional_items',
            PREPARE: 'prepare',
            READY: 'ready',
            BILL_REQUEST: 'bill_request',
            BILL_READY: 'bill_ready',
            PAYMENT_PENDING: 'payment_pending'
        }
    };

    window.addEventListener('click', initAudio, { once: true });
})();