import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { useParams, useLocation, useNavigate } from 'react-router-dom';

// CSS animation cho phụ đề + controls
const subtitleStyle = `
  @keyframes subtitleFadeIn {
    from { opacity: 0; transform: translateY(8px); }
    to   { opacity: 1; transform: translateY(0); }
  }
  .sub-word {
    cursor: pointer;
    margin: 0 3px;
    padding: 2px 4px;
    display: inline-block;
    color: #ffffff;
    text-shadow: 2px 2px 4px rgba(0,0,0,0.9);
    transition: color 0.1s ease, transform 0.1s ease;
    font-size: 24px;
    font-weight: bold;
    white-space: nowrap;
    line-height: 1.4;
  }
  .sub-word:hover {
    color: #FFE234;
    transform: scale(1.05);
  }
  .yt-ctrl-btn {
    background: none;
    border: none;
    color: #fff;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 6px;
    border-radius: 50%;
    transition: background 0.15s;
    font-size: 20px;
    line-height: 1;
  }
  .yt-ctrl-btn:hover { background: rgba(255,255,255,0.12); }
  .progress-bar-wrap {
    width: 100%;
    height: 16px;
    display: flex;
    align-items: center;
    cursor: pointer;
    position: relative;
  }
  .progress-bar-track {
    width: 100%;
    height: 3px;
    background: rgba(255,255,255,0.25);
    border-radius: 3px;
    position: relative;
    transition: height 0.12s;
  }
  .progress-bar-wrap:hover .progress-bar-track { height: 5px; }
  .progress-bar-fill {
    height: 100%;
    background: #ff0000;
    border-radius: 3px;
    position: relative;
  }
  .progress-bar-fill::after {
    content: '';
    position: absolute;
    right: -6px;
    top: 50%;
    transform: translateY(-50%) scale(0);
    width: 12px;
    height: 12px;
    background: #ff0000;
    border-radius: 50%;
    transition: transform 0.12s;
  }
  .progress-bar-wrap:hover .progress-bar-fill::after { transform: translateY(-50%) scale(1); }
`;

// Inject CSS vào trang (chỉ 1 lần)
if (!document.getElementById('sub-style')) {
    const tag = document.createElement('style');
    tag.id = 'sub-style';
    tag.textContent = subtitleStyle;
    document.head.appendChild(tag);
}

const VideoStudy = () => {
    const [subtitles, setSubtitles] = useState([]);
    const [currentSub, setCurrentSub] = useState(null);
    const [currentTime, setCurrentTime] = useState(0);
    const [showVideo, setShowVideo] = useState(false);
    const [isPlaying, setIsPlaying] = useState(false);
    const [activeSubId, setActiveSubId] = useState(null);

    // --- STATE CHO TỪ ĐIỂN ---
    const [wordData, setWordData] = useState(null);
    const [isSearching, setIsSearching] = useState(false);

    const { id } = useParams();
    const location = useLocation();
    const navigate = useNavigate();
    const youtubeId = location.state?.youtubeId;
    const cleanYoutubeId = youtubeId ? youtubeId.trim() : "";

    const progressInterval = useRef(null);
    const playerRef = useRef(null);
    const progressBarRef = useRef(null);
    const isDragging = useRef(false);
    const [dragPercent, setDragPercent] = useState(null);
    const API_URL = `https://localhost:7139/api/subtitles/${id}`;

    useEffect(() => {
        const fetchSubtitles = async () => {
            try {
                console.log("📝 Loading subtitles from database...");
                const response = await axios.get(API_URL);
                let data = response.data || [];
                // Trọng yếu: Bắt buộc sắp xếp phụ đề theo thời gian tăng dần để không bị nhảy loạn
                data.sort((a, b) => a.startTime - b.startTime);
                console.log("✅ Loaded", data.length, "subtitle lines from VTT");
                setSubtitles(data);
            } catch (error) {
                console.error("❌ Error loading subtitles:", error.message);
                setSubtitles([]);
            }
        };
        fetchSubtitles();
    }, [id]);

    // Khởi tạo YouTube IFrame API và poll currentTime mỗi 200ms
    useEffect(() => {
        if (!showVideo) return;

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
            playerRef.current = new window.YT.Player('yt-player', {
                events: {
                    onReady: () => {
                        setIsPlaying(true);
                        progressInterval.current = setInterval(() => {
                            if (playerRef.current && playerRef.current.getCurrentTime) {
                                setCurrentTime(playerRef.current.getCurrentTime());
                            }
                        }, 50); // Polling siêu nhanh 50ms chống trượt chữ
                    },
                    onStateChange: (e) => {
                        // 1 = playing, 2 = paused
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
    }, [showVideo]);

    // Cập nhật currentSub theo currentTime & Xử lý cuộn mượt mà
    useEffect(() => {
        if (subtitles.length === 0) return;
        
        // Tìm phụ đề khớp với giây hiện tại
        const active = subtitles.find(s => currentTime >= s.startTime && currentTime <= s.endTime);
        
        if (active) {
            if (active.subtitleId !== activeSubId) {
                setActiveSubId(active.subtitleId);
                setCurrentSub(active);
                
                // Trọng yếu: Chỉ cuộn mượt mà KHI chuyển câu mới!
                const activeElement = document.getElementById(`sub-${active.subtitleId || active.startTime}`);
                if (activeElement) {
                    activeElement.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                }
            }
        } else {
            // Khoảng lặng: giữ nguyên phụ đề gần nhất trước đó
            if (currentTime < subtitles[0].startTime) {
                setCurrentSub(null);
                setActiveSubId(null);
            } else {
                const pastSubs = subtitles.filter(s => currentTime >= s.endTime);
                if (pastSubs.length > 0) {
                    const latestPast = pastSubs[pastSubs.length - 1];
                    const pastId = latestPast.subtitleId || latestPast.startTime;
                    if (pastId !== activeSubId) {
                        setActiveSubId(pastId);
                        setCurrentSub(latestPast);
                        
                        const activeElement = document.getElementById(`sub-${pastId}`);
                        if (activeElement) {
                            activeElement.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                        }
                    }
                }
            }
        }
    }, [currentTime, subtitles, activeSubId]);

    // Tính index từ đang được "đọc" dựa theo tỷ lệ thời gian trong dòng phụ đề (Đã bỏ theo yêu cầu)
    // const getActiveWordIndex = () => { ... }

    const handleWordClick = async (word) => {
        const cleanWord = word.replace(/[^a-zA-ZÀ-ỹ]/g, "").toLowerCase();
        if (!cleanWord) return;

        setIsSearching(true);
        setWordData(null);
        try {
            // Lấy dữ liệu từ API Backend (đã cào từ Cambridge Dictionary)
            const res = await axios.get(`https://localhost:7139/api/dictionary/${cleanWord}`);
            setWordData(res.data);
        } catch (error) {
            console.error("Lỗi tra từ:", error);
            setWordData({ error: "Không tìm thấy thông tin từ điển Cambridge cho từ này!" });
        } finally {
            setIsSearching(false);
        }
    };

    const handleSaveWord = async () => {
        const userString = localStorage.getItem('user');
        if (!userString) {
            alert('Bạn cần đăng nhập để lưu từ!');
            navigate('/login');
            return;
        }

        const user = JSON.parse(userString);
        
        try {
            const firstMeaning = wordData.meanings && wordData.meanings.length > 0 
                ? wordData.meanings[0].definitions[0] 
                : null;
                
            const payload = {
                userId: user.userId,
                word: wordData.word,
                meaning: wordData.vietnamese || (firstMeaning ? firstMeaning.translation : wordData.word),
                pronunciation: wordData.phonetic || "",
                contextSentence: firstMeaning && firstMeaning.example ? firstMeaning.example : "",
                videoId: id
            };

            const res = await axios.post('https://localhost:7139/api/savedvocabularies', payload);
            alert(res.data.message || 'Đã lưu từ vựng thành công vào Sổ tay!');
        } catch (error) {
            console.error('Lỗi khi lưu từ:', error);
            alert('Có lỗi xảy ra khi lưu từ!');
        }
    };

    const duration = currentSub ? currentSub.endTime - currentSub.startTime : 0;

    // Tổng thời lượng video (giây): lấy từ dòng phụ đề cuối
    const totalDuration = subtitles.length > 0
        ? Math.max(...subtitles.map(s => s.endTime))
        : 0;

    const formatTime = (s) => {
        const m = Math.floor(s / 60);
        const sec = Math.floor(s % 60);
        return `${m}:${sec.toString().padStart(2, '0')}`;
    };

    return (
        <div style={{ maxWidth: '800px', margin: '0 auto', textAlign: 'center', fontFamily: 'Arial' }}>
            <button
                onClick={() => navigate('/')}
                style={{ padding: '10px', marginBottom: '10px', cursor: 'pointer', float: 'left' }}
            >
                ⬅ Quay lại
            </button>
            <div style={{ clear: 'both' }}></div>

            <h2>Phòng Luyện Nghe</h2>

            {/* TRÌNH PHÁT VIDEO CUSTOM */}
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '8px', flexDirection: 'column', alignItems: 'center' }}>
                {!cleanYoutubeId ? (
                    <p style={{ color: 'red' }}>Lỗi: Không tải được link Video. Vui lòng quay lại Trang chủ và bấm lại vào Video!</p>
                ) : !showVideo ? (
                    /* ẢNH BÌA */
                    <div
                        style={{ position: 'relative', width: '640px', height: '360px', cursor: 'pointer', backgroundColor: 'black', borderRadius: '12px', overflow: 'hidden', boxShadow: '0 8px 30px rgba(0,0,0,0.5)' }}
                        onClick={() => setShowVideo(true)}
                    >
                        <img
                            src={`https://img.youtube.com/vi/${cleanYoutubeId}/hqdefault.jpg`}
                            alt="Thumbnail"
                            style={{ width: '100%', height: '100%', objectFit: 'cover', opacity: 0.85 }}
                        />
                        <div style={{
                            position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
                            backgroundColor: 'rgba(220,0,0,0.9)', color: 'white', padding: '15px 35px',
                            borderRadius: '12px', fontSize: '24px', fontWeight: 'bold',
                            boxShadow: '0 4px 15px rgba(0,0,0,0.5)'
                        }}>
                            ▶ XEM VIDEO
                        </div>
                    </div>
                ) : (
                    /* VIDEO PLAYER CUSTOM - ẩn hết branding YouTube */
                    <div style={{ width: '640px', borderRadius: '12px', overflow: 'hidden', boxShadow: '0 8px 30px rgba(0,0,0,0.5)', background: '#000' }}>
                        {/* Video iframe - ẩn controls YouTube */}
                        <div style={{ position: 'relative', width: '640px', height: '360px', background: '#000' }}>
                            <iframe
                                id="yt-player"
                                width="640"
                                height="360"
                                src={`https://www.youtube.com/embed/${cleanYoutubeId}?autoplay=1&enablejsapi=1&controls=0&modestbranding=1&rel=0&showinfo=0&iv_load_policy=3&disablekb=1`}
                                frameBorder="0"
                                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                allowFullScreen
                                style={{ display: 'block', pointerEvents: 'none' }}
                                title="Video player"
                            />

                        </div>

                        {/* Custom Controls Bar - YouTube style */}
                        <div style={{ background: '#111', padding: '4px 12px 10px' }}>

                            {/* Progress bar */}
                            <div
                                style={{ width: '100%', height: '18px', display: 'flex', alignItems: 'center', cursor: 'pointer', padding: '0 2px' }}
                                onClick={(e) => {
                                    if (!playerRef.current) return;
                                    const rect = e.currentTarget.getBoundingClientRect();
                                    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                                    playerRef.current.seekTo(ratio * totalDuration, true);
                                }}
                            >
                                <div style={{ width: '100%', height: '4px', background: 'rgba(255,255,255,0.25)', borderRadius: '4px', position: 'relative' }}>
                                    <div style={{
                                        height: '100%',
                                        background: '#ff0000',
                                        borderRadius: '4px',
                                        width: `${totalDuration > 0 ? (currentTime / totalDuration) * 100 : 0}%`,
                                        transition: 'width 0.2s linear',
                                        position: 'relative'
                                    }}>
                                        <div style={{
                                            position: 'absolute', right: '-6px', top: '50%',
                                            transform: 'translateY(-50%)',
                                            width: '12px', height: '12px',
                                            background: '#ff0000', borderRadius: '50%'
                                        }} />
                                    </div>
                                </div>
                            </div>

                            {/* Buttons row */}
                            <div style={{ display: 'flex', alignItems: 'center', gap: '4px', marginTop: '2px' }}>

                                {/* Play / Pause */}
                                <button className="yt-ctrl-btn" title={isPlaying ? 'Tạm dừng' : 'Phát'}
                                    onClick={() => {
                                        if (!playerRef.current) return;
                                        isPlaying ? playerRef.current.pauseVideo() : playerRef.current.playVideo();
                                    }}
                                >
                                    {isPlaying
                                        ? <svg width="20" height="20" viewBox="0 0 24 24" fill="white"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>
                                        : <svg width="20" height="20" viewBox="0 0 24 24" fill="white"><polygon points="5,3 19,12 5,21"/></svg>
                                    }
                                </button>

                                {/* Rewind 10s */}
                                <button className="yt-ctrl-btn" title="Tua lại 10 giây"
                                    onClick={() => playerRef.current?.seekTo(Math.max(0, currentTime - 10), true)}
                                >
                                    <svg width="22" height="22" viewBox="0 0 24 24" fill="white">
                                        <path d="M12 5V1L7 6l5 5V7c3.31 0 6 2.69 6 6s-2.69 6-6 6-6-2.69-6-6H4c0 4.42 3.58 8 8 8s8-3.58 8-8-3.58-8-8-8z"/>
                                        <text x="7.5" y="15.5" fontSize="6" fill="white" fontWeight="bold">10</text>
                                    </svg>
                                </button>

                                {/* Forward 10s */}
                                <button className="yt-ctrl-btn" title="Tua tới 10 giây"
                                    onClick={() => playerRef.current?.seekTo(Math.min(totalDuration, currentTime + 10), true)}
                                >
                                    <svg width="22" height="22" viewBox="0 0 24 24" fill="white">
                                        <path d="M12 5V1l5 5-5 5V7c-3.31 0-6 2.69-6 6s2.69 6 6 6 6-2.69 6-6h2c0 4.42-3.58 8-8 8s-8-3.58-8-8 3.58-8 8-8z"/>
                                        <text x="7.5" y="15.5" fontSize="6" fill="white" fontWeight="bold">10</text>
                                    </svg>
                                </button>

                                {/* Thời gian */}
                                <span style={{ color: 'rgba(255,255,255,0.8)', fontSize: '13px', fontFamily: 'monospace', marginLeft: '4px' }}>
                                    {formatTime(currentTime)} / {formatTime(totalDuration)}
                                </span>

                                <div style={{ flex: 1 }} />

                                {/* Fullscreen */}
                                <button className="yt-ctrl-btn" title="Toàn màn hình"
                                    onClick={() => document.getElementById('yt-player')?.requestFullscreen?.()}
                                >
                                    <svg width="20" height="20" viewBox="0 0 24 24" fill="white">
                                        <path d="M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z"/>
                                    </svg>
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* TOÀN BỘ PHỤ ĐỀ TRỰC QUAN (INTERACTIVE TRANSCRIPT) */}
            <div 
                style={{
                    background: 'linear-gradient(135deg, #1e1e2f 0%, #11111d 100%)',
                    padding: '16px 20px',
                    borderRadius: '16px',
                    marginBottom: '20px',
                    height: '200px',
                    overflowY: 'auto',
                    boxShadow: '0 8px 32px rgba(0,0,0,0.4)',
                    border: '1px solid rgba(255, 226, 52, 0.15)',
                    textAlign: 'left',
                    scrollBehavior: 'smooth'
                }}
            >
                {subtitles.length > 0 ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                        {subtitles.map((sub) => {
                            const isActive = activeSubId === (sub.subtitleId || sub.startTime);
                            return (
                                <div 
                                    id={`sub-${sub.subtitleId || sub.startTime}`}
                                    key={sub.subtitleId || sub.startTime}
                                    style={{
                                        display: 'flex',
                                        alignItems: 'flex-start',
                                        padding: '12px 16px',
                                        borderRadius: '8px',
                                        backgroundColor: isActive ? 'rgba(255, 226, 52, 0.12)' : 'transparent',
                                        borderLeft: isActive ? '4px solid #FFE234' : '4px solid transparent',
                                        transition: 'all 0.25s ease',
                                        opacity: isActive ? 1 : 0.6
                                    }}
                                >
                                    <div style={{ 
                                        minWidth: '50px', 
                                        paddingTop: '2px',
                                        color: isActive ? '#FFE234' : '#888',
                                        fontFamily: 'monospace',
                                        fontSize: '14px',
                                        fontWeight: isActive ? 'bold' : 'normal'
                                    }}>
                                        {formatTime(sub.startTime)}
                                    </div>
                                    <div style={{ flex: 1, display: 'flex', flexWrap: 'wrap', gap: '4px 6px', lineHeight: '1.5' }}>
                                        {sub.textContent.trim().split(' ').map((word, wordIdx) => (
                                            <span
                                                key={wordIdx}
                                                className="sub-word"
                                                onClick={() => handleWordClick(word)}
                                                style={{
                                                    fontSize: '18px',
                                                    fontWeight: isActive ? 'bold' : 'normal',
                                                    color: isActive ? '#FFE234' : '#ffffff',
                                                    textShadow: isActive ? '0 0 10px rgba(255, 226, 52, 0.4)' : '1px 1px 2px rgba(0,0,0,0.6)',
                                                    cursor: 'pointer',
                                                    transition: 'all 0.15s ease',
                                                    margin: 0,
                                                    whiteSpace: 'nowrap'
                                                }}
                                                title="Bấm để tra từ điển"
                                            >
                                                {word}
                                            </span>
                                        ))}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                ) : (
                    <span style={{ color: 'rgba(255,255,255,0.4)', fontSize: '18px', fontStyle: 'italic', display: 'block', textAlign: 'center', marginTop: '100px' }}>
                        ⏳ Đang tải phụ đề...
                    </span>
                )}
            </div>

            {/* BẢNG TỪ ĐIỂN */}
            {isSearching && <p>Đang tra từ điển...</p>}

            {wordData && !isSearching && (
                <div style={{
                    marginTop: '20px', padding: '20px', border: '2px solid #007bff',
                    borderRadius: '10px', backgroundColor: '#e9f5ff', textAlign: 'left'
                }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <h3 style={{ margin: 0, color: '#007bff', fontSize: '24px' }}>
                            {wordData.word} <span style={{ color: '#555', fontSize: '18px', fontWeight: 'normal' }}>{wordData.phonetic}</span>
                        </h3>
                        <div style={{ display: 'flex', gap: '10px' }}>
                            {!wordData.error && (
                                <button onClick={handleSaveWord} style={{ padding: '8px 15px', cursor: 'pointer', backgroundColor: '#28a745', color: 'white', border: 'none', borderRadius: '5px', fontWeight: 'bold' }}>
                                    💾 Lưu từ này
                                </button>
                            )}
                            <button onClick={() => setWordData(null)} style={{ padding: '8px 15px', cursor: 'pointer', backgroundColor: '#dc3545', color: 'white', border: 'none', borderRadius: '5px' }}>Đóng ❌</button>
                        </div>
                    </div>

                    {wordData.error ? (
                        <p style={{ color: 'red', marginTop: '15px' }}>{wordData.error}</p>
                    ) : (
                        <div style={{ marginTop: '15px' }}>
                            {wordData.vietnamese && (
                                <div style={{ marginBottom: '15px', padding: '10px', backgroundColor: '#fff', borderRadius: '8px', borderLeft: '4px solid #28a745' }}>
                                    <strong style={{ color: '#28a745' }}>Nghĩa tiếng Việt:</strong>
                                    <p style={{ margin: '5px 0 0 0', fontSize: '18px', fontWeight: 'bold' }}>{wordData.vietnamese}</p>
                                </div>
                            )}
                            
                            {wordData.meanings?.length > 0 ? (
                                <div style={{ marginBottom: '10px' }}>
                                    <strong style={{ color: '#007bff' }}>Nghĩa tiếng Anh:</strong>
                                    {wordData.meanings.slice(0, 2).map((meaning, idx) => (
                                        <div key={idx} style={{ marginTop: '8px', paddingLeft: '10px', borderLeft: '2px solid #ccc' }}>
                                            <strong style={{ color: '#555' }}>[{meaning.partOfSpeech}]</strong>
                                            <p style={{ margin: '5px 0' }}>- {meaning.definitions[0]?.definition}</p>
                                            {meaning.definitions[0]?.example && (
                                                <p style={{ margin: '5px 0', fontStyle: 'italic', color: '#666' }}>
                                                    VD: "{meaning.definitions[0].example}"
                                                </p>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <p style={{ color: '#666', fontStyle: 'italic' }}>Không có thêm dữ liệu từ điển Anh-Anh.</p>
                            )}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

export default VideoStudy;