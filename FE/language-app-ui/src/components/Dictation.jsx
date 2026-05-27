import React, { useState, useEffect, useRef, useCallback } from 'react';
import axios from 'axios';
import { useParams, useLocation, useNavigate } from 'react-router-dom';

const cleanText = (text) => {
    return text.toLowerCase().replace(/[^\w\s\u00C0-\u017F]/g, '');
};

const getWords = (text) => {
    return cleanText(text).trim().split(/\s+/).filter(w => w.length > 0);
};

const Dictation = () => {
    const { id } = useParams();
    const location = useLocation();
    const navigate = useNavigate();
    const youtubeId = location.state?.youtubeId;
    const cleanYoutubeId = youtubeId ? youtubeId.trim() : "";

    const [subtitles, setSubtitles] = useState([]);
    const [currentSub, setCurrentSub] = useState(null);
    const [userInput, setUserInput] = useState('');
    const [isSubmitted, setIsSubmitted] = useState(false);
    const [isCorrect, setIsCorrect] = useState(false);
    const [wrongCount, setWrongCount] = useState(0);
    const [hints, setHints] = useState([]);
    const [translation, setTranslation] = useState('');
    const [playbackRate, setPlaybackRate] = useState(1);
    const [isPlaying, setIsPlaying] = useState(false);
    const [isLoadingSubs, setIsLoadingSubs] = useState(true);

    const playerRef = useRef(null);
    const progressInterval = useRef(null);
    const textareaRef = useRef(null);

    const API_URL = `https://localhost:7139/api/subtitles/${id}`;

    useEffect(() => {
        const fetchSubtitles = async () => {
            try {
                const response = await axios.get(API_URL);
                let data = response.data || [];
                // Lọc những phụ đề quá ngắn (dưới 1s hoặc chỉ có 1 từ) nếu cần, ở đây giữ nguyên
                data.sort((a, b) => a.startTime - b.startTime);
                setSubtitles(data);
                setIsLoadingSubs(false);
            } catch (error) {
                console.error("Error loading subtitles:", error);
                setIsLoadingSubs(false);
            }
        };
        fetchSubtitles();
    }, [API_URL]);

    // Init YouTube Player
    useEffect(() => {
        if (!cleanYoutubeId) return;

        const loadAPI = () => {
            if (!document.getElementById('yt-api-script')) {
                const tag = document.createElement('script');
                tag.id = 'yt-api-script';
                tag.src = "https://www.youtube.com/iframe_api";
                document.head.appendChild(tag);
            }
        };
        loadAPI();

        const initPlayer = () => {
            playerRef.current = new window.YT.Player('yt-player-dictation', {
                events: {
                    onReady: () => {
                        console.log("Player ready");
                        // Khi player sẵn sàng và đã tải phụ đề, chọn câu ngẫu nhiên
                        if (subtitles.length > 0 && !currentSub) {
                            pickRandomSub(subtitles);
                        }
                    },
                    onStateChange: (e) => {
                        setIsPlaying(e.data === 1);
                    }
                }
            });
        };

        if (window.YT && window.YT.Player) {
            initPlayer();
        } else {
            window.onYouTubeIframeAPIReady = initPlayer;
        }

        return () => {
            if (progressInterval.current) clearInterval(progressInterval.current);
        };
    }, [cleanYoutubeId, subtitles]);

    const playSegment = useCallback((sub) => {
        if (!playerRef.current || !playerRef.current.seekTo) return;
        
        playerRef.current.seekTo(sub.startTime, true);
        playerRef.current.playVideo();
        
        if (progressInterval.current) clearInterval(progressInterval.current);
        
        progressInterval.current = setInterval(() => {
            if (playerRef.current && playerRef.current.getCurrentTime) {
                const currentTime = playerRef.current.getCurrentTime();
                if (currentTime >= sub.endTime) {
                    playerRef.current.pauseVideo();
                    clearInterval(progressInterval.current);
                }
            }
        }, 50);
    }, []);

    const pickRandomSub = useCallback((subs = subtitles) => {
        if (subs.length === 0) return;
        const randomIndex = Math.floor(Math.random() * subs.length);
        const sub = subs[randomIndex];
        setCurrentSub(sub);
        setUserInput('');
        setIsSubmitted(false);
        setIsCorrect(false);
        setWrongCount(0);
        setTranslation('');
        
        const words = getWords(sub.textContent);
        setHints(new Array(words.length).fill(0));

        if (textareaRef.current) {
            textareaRef.current.focus();
        }
        // Delay slighty to ensure player state is updated
        setTimeout(() => playSegment(sub), 500);
    }, [subtitles, playSegment]);

    useEffect(() => {
        // Tự động pick câu khi load xong
        if (subtitles.length > 0 && !currentSub && playerRef.current && playerRef.current.getPlayerState) {
            pickRandomSub(subtitles);
        }
    }, [subtitles, currentSub, pickRandomSub]);

    // Quản lý tốc độ phát
    useEffect(() => {
        if (playerRef.current && playerRef.current.setPlaybackRate) {
            playerRef.current.setPlaybackRate(playbackRate);
        }
    }, [playbackRate]);

    // Xử lý phím tắt toàn cục
    useEffect(() => {
        const handleGlobalKeyDown = (e) => {
            // Nếu nhấn Ctrl, xử lý phím tắt
            if (e.ctrlKey) {
                switch (e.code) {
                    case 'Space':
                        e.preventDefault(); // Tránh scroll trang
                        if (playerRef.current) {
                            if (isPlaying) playerRef.current.pauseVideo();
                            else {
                                // Nếu đang pause nhưng đã vượt quá endTime thì quay lại startTime
                                const time = playerRef.current.getCurrentTime();
                                if (currentSub && time >= currentSub.endTime) {
                                    playSegment(currentSub);
                                } else {
                                    playerRef.current.playVideo();
                                }
                            }
                        }
                        break;
                    case 'ArrowLeft':
                        e.preventDefault();
                        if (playerRef.current && currentSub) {
                            const newTime = Math.max(currentSub.startTime, playerRef.current.getCurrentTime() - 2);
                            playerRef.current.seekTo(newTime, true);
                        }
                        break;
                    case 'ArrowUp':
                        e.preventDefault();
                        setPlaybackRate(prev => Math.min(prev + 0.25, 2));
                        break;
                    case 'ArrowDown':
                        e.preventDefault();
                        setPlaybackRate(prev => Math.max(prev - 0.25, 0.5));
                        break;
                    default:
                        break;
                }
            }
        };

        window.addEventListener('keydown', handleGlobalKeyDown);
        return () => window.removeEventListener('keydown', handleGlobalKeyDown);
    }, [isPlaying, currentSub, playSegment]);

    const fetchTranslation = async (text) => {
        try {
            const res = await axios.get(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=en|vi`);
            if (res.data && res.data.responseData) {
                setTranslation(res.data.responseData.translatedText);
            }
        } catch (error) {
            console.error("Lỗi dịch:", error);
            setTranslation("Không thể tải bản dịch lúc này.");
        }
    };

    const handleHint = () => {
        if (!currentSub || isSubmitted) return;
        const originalWords = getWords(currentSub.textContent);
        const userWords = getWords(userInput);

        let firstWrongIndex = -1;
        for (let i = 0; i < originalWords.length; i++) {
            if (userWords[i] !== originalWords[i]) {
                firstWrongIndex = i;
                break;
            }
        }

        if (firstWrongIndex !== -1) {
            setHints(prev => {
                const newHints = [...prev];
                if (newHints[firstWrongIndex] < originalWords[firstWrongIndex].length) {
                    newHints[firstWrongIndex] += 1;
                }
                return newHints;
            });
            if (textareaRef.current) textareaRef.current.focus();
        }
    };

    const handleSubmitAnswer = () => {
        if (!currentSub) return;
        
        const originalWords = getWords(currentSub.textContent);
        const userWords = getWords(userInput);
        
        let wrong = 0;
        for (let i = 0; i < originalWords.length; i++) {
            if (originalWords[i] !== userWords[i]) {
                wrong++;
            }
        }
        
        if (userWords.length > originalWords.length) {
            wrong += (userWords.length - originalWords.length);
        }

        setWrongCount(wrong);
        setIsCorrect(wrong === 0);
        setIsSubmitted(true);
        fetchTranslation(currentSub.textContent);
    };

    const handleInputKeyDown = (e) => {
        if (e.key === 'Enter') {
            if (e.ctrlKey) {
                e.preventDefault();
                handleHint();
            } else if (!e.shiftKey) {
                e.preventDefault();
                handleSubmitAnswer();
            }
        } else if (e.key === 'Tab') {
            e.preventDefault();
            handleHint();
        }
    };

    if (isLoadingSubs) {
        return <div style={{ textAlign: 'center', marginTop: '50px', color: 'white' }}>Đang tải dữ liệu phụ đề...</div>;
    }

    if (subtitles.length === 0) {
        return <div style={{ textAlign: 'center', marginTop: '50px', color: 'white' }}>Video này chưa có phụ đề. Vui lòng quay lại.</div>;
    }

    const originalWords = currentSub ? getWords(currentSub.textContent) : [];
    const userWords = getWords(userInput);

    return (
        <div style={{ maxWidth: '800px', margin: '40px auto', padding: '20px', fontFamily: 'Arial', backgroundColor: '#1e1e2f', borderRadius: '16px', color: 'white', boxShadow: '0 8px 32px rgba(0,0,0,0.4)' }}>
            <button
                onClick={() => navigate('/')}
                style={{ padding: '8px 16px', marginBottom: '20px', cursor: 'pointer', backgroundColor: '#333', color: 'white', border: 'none', borderRadius: '8px', fontWeight: 'bold' }}
            >
                ⬅ Quay lại
            </button>
            
            <h2 style={{ textAlign: 'center', color: '#FFE234', marginTop: 0 }}>🎧 Nghe chép chính tả</h2>

            {/* Hidden Player */}
            <div style={{ position: 'absolute', top: '-9999px', left: '-9999px' }}>
                <iframe
                    id="yt-player-dictation"
                    width="640"
                    height="360"
                    src={`https://www.youtube.com/embed/${cleanYoutubeId}?enablejsapi=1&controls=0&modestbranding=1&rel=0`}
                    frameBorder="0"
                    allow="autoplay; encrypted-media"
                    title="Hidden Player"
                />
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#2a2a40', padding: '15px', borderRadius: '12px', marginBottom: '20px' }}>
                <div>
                    <span style={{ fontSize: '14px', color: '#aaa', display: 'block', marginBottom: '5px' }}>Trạng thái</span>
                    <strong style={{ color: isPlaying ? '#4caf50' : '#f44336' }}>{isPlaying ? '▶ Đang phát' : '⏸ Đã dừng'}</strong>
                </div>
                <div>
                    <span style={{ fontSize: '14px', color: '#aaa', display: 'block', marginBottom: '5px' }}>Tốc độ (Ctrl + Lên/Xuống)</span>
                    <strong>{playbackRate}x</strong>
                </div>
                <div>
                    <button 
                        onClick={() => currentSub && playSegment(currentSub)}
                        style={{ padding: '10px 15px', backgroundColor: '#007bff', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '5px' }}
                    >
                        🔄 Nghe lại (Ctrl + Space)
                    </button>
                </div>
            </div>

            {currentSub && (
                <div style={{ backgroundColor: '#11111d', padding: '20px', borderRadius: '12px', border: '1px solid rgba(255, 226, 52, 0.2)' }}>
                    <div style={{ marginBottom: '15px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: '16px', fontWeight: 'bold', color: '#888' }}>
                            Số từ cần điền: <span style={{ color: '#FFE234', fontSize: '20px' }}>{originalWords.length}</span>
                        </span>
                    </div>

                    {/* Hiển thị số từ dưới dạng gạch dưới hoặc kết quả chấm điểm */}
                    <div style={{ marginBottom: '20px', fontSize: '22px', lineHeight: '1.8', display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                        {originalWords.map((origWord, idx) => {
                            let displayWord = '';
                            let color = '#555';
                            
                            if (isSubmitted) {
                                if (idx < userWords.length) {
                                    displayWord = userWords[idx];
                                    color = (origWord === userWords[idx]) ? '#4caf50' : '#f44336'; // Xanh nếu đúng, đỏ nếu sai
                                } else {
                                    displayWord = '?';
                                    color = '#f44336'; // Thiếu từ
                                }
                            } else {
                                if (hints[idx] > 0) {
                                    const revealed = origWord.slice(0, hints[idx]);
                                    const hidden = '_'.repeat(origWord.length - hints[idx]);
                                    displayWord = revealed + hidden;
                                    color = '#FFE234'; // Vàng cho phần gợi ý
                                } else {
                                    displayWord = '_'.repeat(origWord.length);
                                }
                            }

                            return (
                                <span key={idx} style={{ color: color, fontWeight: 'bold' }}>
                                    {displayWord}
                                </span>
                            );
                        })}
                    </div>

                    {!isSubmitted ? (
                        <>
                            <textarea
                                ref={textareaRef}
                                value={userInput}
                                onChange={(e) => setUserInput(e.target.value)}
                                onKeyDown={handleInputKeyDown}
                                placeholder="Gõ những gì bạn nghe được vào đây..."
                                rows={3}
                                style={{
                                    width: '100%',
                                    padding: '15px',
                                    borderRadius: '8px',
                                    border: '2px solid #555',
                                    backgroundColor: '#222',
                                    color: 'white',
                                    fontSize: '18px',
                                    boxSizing: 'border-box',
                                    resize: 'vertical',
                                    outline: 'none',
                                    transition: 'border-color 0.2s'
                                }}
                                onFocus={(e) => e.target.style.borderColor = '#FFE234'}
                                onBlur={(e) => e.target.style.borderColor = '#555'}
                            />
                            <div style={{ marginTop: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <span style={{ fontSize: '13px', color: '#aaa' }}>Mẹo: Ctrl + Trái để tua lại 2s. Nhấn Tab hoặc Ctrl + Enter để xem gợi ý.</span>
                                <div style={{ display: 'flex', gap: '10px' }}>
                                    <button 
                                        onClick={handleHint}
                                        style={{ padding: '10px 20px', backgroundColor: '#555', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold' }}
                                    >
                                        Gợi ý (Tab)
                                    </button>
                                    <button 
                                        onClick={handleSubmitAnswer}
                                        style={{ padding: '10px 20px', backgroundColor: '#4caf50', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold' }}
                                    >
                                        Nộp bài (Enter)
                                    </button>
                                </div>
                            </div>
                        </>
                    ) : (
                        <div style={{ marginTop: '20px', padding: '20px', backgroundColor: isCorrect ? 'rgba(76, 175, 80, 0.1)' : 'rgba(244, 67, 54, 0.1)', border: `2px solid ${isCorrect ? '#4caf50' : '#f44336'}`, borderRadius: '12px' }}>
                            <h3 style={{ color: isCorrect ? '#4caf50' : '#f44336', marginTop: 0 }}>
                                {isCorrect ? '🎉 Chính xác hoàn toàn!' : `❌ Bạn làm sai ${wrongCount} từ`}
                            </h3>
                            
                            <div style={{ marginTop: '15px' }}>
                                <span style={{ color: '#aaa', fontSize: '13px', display: 'block', marginBottom: '5px' }}>Đáp án đúng:</span>
                                <p style={{ fontSize: '20px', lineHeight: '1.6', fontWeight: 'bold', color: 'white', margin: 0 }}>
                                    {currentSub.textContent}
                                </p>
                            </div>
                            
                            {translation ? (
                                <div style={{ marginTop: '15px', padding: '15px', backgroundColor: '#2a2a40', borderRadius: '8px', borderLeft: '4px solid #FFE234' }}>
                                    <span style={{ color: '#aaa', fontSize: '13px', display: 'block', marginBottom: '5px' }}>Dịch nghĩa:</span>
                                    <span style={{ fontSize: '18px', color: '#eee' }}>{translation}</span>
                                </div>
                            ) : (
                                <div style={{ marginTop: '15px', color: '#aaa', fontStyle: 'italic' }}>Đang dịch nghĩa...</div>
                            )}

                            <button 
                                onClick={() => pickRandomSub(subtitles)}
                                style={{ marginTop: '20px', width: '100%', padding: '12px', backgroundColor: '#FFE234', color: '#000', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold', fontSize: '16px' }}
                            >
                                Câu tiếp theo ➡
                            </button>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

export default Dictation;
