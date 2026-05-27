import React, { useState } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';

// Chuyển đổi thời gian SRT "HH:MM:SS,mmm" sang số giây (decimal)
const srtTimeToSeconds = (timeStr) => {
    // Format: 00:00:01,520
    const [hms, ms] = timeStr.trim().split(',');
    const [h, m, s] = hms.split(':').map(Number);
    return h * 3600 + m * 60 + s + (Number(ms) / 1000);
};

// Chuyển đổi thời gian VTT "HH:MM:SS.mmm" sang số giây (decimal)
const vttTimeToSeconds = (timeStr) => {
    // Format: 00:00:01.520 hoặc 00:01.520
    const trimmed = timeStr.trim();
    const parts = trimmed.split(':');
    
    if (parts.length === 3) {
        // HH:MM:SS.mmm
        const [h, m, secPart] = parts;
        const [s, ms] = secPart.split('.');
        return parseInt(h) * 3600 + parseInt(m) * 60 + parseInt(s) + (parseInt(ms) / 1000);
    } else if (parts.length === 2) {
        // MM:SS.mmm
        const [m, secPart] = parts;
        const [s, ms] = secPart.split('.');
        return parseInt(m) * 60 + parseInt(s) + (parseInt(ms) / 1000);
    }
    return 0;
};

// Parse nội dung SRT thành mảng subtitle DTO
const parseSRT = (srtText) => {
    const blocks = srtText.trim().split(/\n\s*\n/); // Tách theo dòng trắng
    const result = [];
    let order = 0;

    blocks.forEach(block => {
        const lines = block.trim().split('\n');
        if (lines.length < 3) return;

        // Dòng 1: số thứ tự (bỏ qua)
        // Dòng 2: "00:00:00,000 --> 00:00:01,520"
        const timeLine = lines[1];
        if (!timeLine || !timeLine.includes('-->')) return;

        const [startStr, endStr] = timeLine.split('-->');
        const startTime = srtTimeToSeconds(startStr);
        const endTime = srtTimeToSeconds(endStr);

        // Dòng 3 trở đi: nội dung text (có thể nhiều dòng)
        const textContent = lines.slice(2).join(' ').trim();

        result.push({ startTime, endTime, textContent, lineOrder: order++ });
    });

    return result;
};

// Parse nội dung VTT thành mảng subtitle DTO
const parseVTT = (vttText) => {
    const lines = vttText.trim().split('\n');
    const result = [];
    let order = 0;
    
    // Bỏ qua header "WEBVTT"
    let i = 0;
    while (i < lines.length && !lines[i].includes('-->')) {
        i++;
    }

    while (i < lines.length) {
        const timeLine = lines[i].trim();
        
        if (timeLine.includes('-->')) {
            const [startStr, endStr] = timeLine.split('-->');
            const startTime = vttTimeToSeconds(startStr);
            const endTime = vttTimeToSeconds(endStr);

            // Dòng tiếp theo là nội dung
            i++;
            let textContent = '';
            while (i < lines.length && lines[i].trim() !== '') {
                textContent += (textContent ? ' ' : '') + lines[i].trim();
                i++;
            }

            if (textContent) {
                result.push({ startTime, endTime, textContent, lineOrder: order++ });
            }
        }
        i++;
    }

    return result;
};

const AddVideo = () => {
    const navigate = useNavigate();
    const [title, setTitle] = useState('');
    const [youtubeId, setYoutubeId] = useState('');
    const [difficultyLevel, setDifficultyLevel] = useState('Dễ');
    const [subtitlesText, setSubtitlesText] = useState('');
    const [loading, setLoading] = useState(false);
    const [generatingAI, setGeneratingAI] = useState(false);
    const [previewCount, setPreviewCount] = useState(null);
    const [subtitleFormat, setSubtitleFormat] = useState('srt'); // srt or vtt

    const dtoToSrt = (dtos) => {
        const formatTime = (totalSeconds) => {
            const h = Math.floor(totalSeconds / 3600);
            const m = Math.floor((totalSeconds % 3600) / 60);
            const s = Math.floor(totalSeconds % 60);
            const ms = Math.floor((totalSeconds % 1) * 1000);
            return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
        };
        return dtos.map((dto, index) => {
            return `${index + 1}\n${formatTime(dto.startTime)} --> ${formatTime(dto.endTime)}\n${dto.textContent}`;
        }).join('\n\n');
    };

    const handleFileUpload = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
            const content = event.target.result;
            setSubtitlesText(content);
            
            // Auto-detect format
            if (content.includes('WEBVTT')) {
                setSubtitleFormat('vtt');
                const parsed = parseVTT(content);
                setPreviewCount(parsed.length);
            } else {
                setSubtitleFormat('srt');
                const parsed = parseSRT(content);
                setPreviewCount(parsed.length);
            }
        };
        reader.readAsText(file);
    };

    const handleGenerateAI = async () => {
        if (!youtubeId.trim()) {
            alert("Vui lòng nhập Youtube ID trước khi tạo phụ đề tự động!");
            return;
        }
        setGeneratingAI(true);
        try {
            const response = await axios.post(`https://localhost:7139/api/subtitles/generate-from-youtube?youtubeId=${youtubeId}`);
            const srtContent = dtoToSrt(response.data);
            setSubtitlesText(srtContent);
            setSubtitleFormat('srt');
            setPreviewCount(response.data.length);
            alert("Lấy phụ đề từ YouTube thành công! Bạn có thể xem trước nội dung bên dưới trước khi lưu.");
        } catch (error) {
            console.error("Lỗi lấy phụ đề:", error);
            alert("❌ Không thể lấy phụ đề: " + (error.response?.data || error.message));
        } finally {
            setGeneratingAI(false);
        }
    };

    const handleSubtitleChange = (e) => {
        const val = e.target.value;
        setSubtitlesText(val);
        if (val.trim()) {
            let parsed = [];
            if (val.includes('WEBVTT') || val.includes('-->') && !val.match(/^\d+\n/m)) {
                setSubtitleFormat('vtt');
                parsed = parseVTT(val);
            } else {
                setSubtitleFormat('srt');
                parsed = parseSRT(val);
            }
            setPreviewCount(parsed.length);
        } else {
            setPreviewCount(null);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);

        try {
            // 1. Tạo Video
            const videoRes = await axios.post('https://localhost:7139/api/videos', {
                title,
                youtubeId: youtubeId.trim(),
                difficultyLevel
            });

            const newVideoId = videoRes.data.videoId;

            // 2. Parse và lưu phụ đề (SRT hoặc VTT)
            if (subtitlesText.trim() !== '') {
                let subtitleDtos = [];
                
                if (subtitleFormat === 'vtt') {
                    subtitleDtos = parseVTT(subtitlesText);
                } else {
                    subtitleDtos = parseSRT(subtitlesText);
                }

                if (subtitleDtos.length > 0) {
                    await axios.post(`https://localhost:7139/api/subtitles/${newVideoId}`, subtitleDtos);
                }
            }

            alert(`✅ Thêm video thành công với ${previewCount || 0} dòng phụ đề!`);
            navigate('/');
        } catch (error) {
            console.error("Lỗi khi thêm video:", error);
            alert("❌ Có lỗi xảy ra: " + (error.response?.data || error.message));
        } finally {
            setLoading(false);
        }
    };

    return (
        <div style={{ maxWidth: '800px', margin: '0 auto', padding: '20px', fontFamily: 'Arial' }}>
            <button onClick={() => navigate('/')} style={{ padding: '10px', marginBottom: '20px', cursor: 'pointer', backgroundColor: '#f0f0f0', border: '1px solid #ccc', borderRadius: '5px' }}>
                ⬅ Quay lại
            </button>
            <h2 style={{ textAlign: 'center', marginBottom: '20px' }}>Thêm Video Mới</h2>
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
                <div>
                    <label style={{ fontWeight: 'bold' }}>Tiêu đề Video: </label>
                    <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} required style={{ width: '100%', padding: '10px', borderRadius: '5px', border: '1px solid #ccc', marginTop: '5px', boxSizing: 'border-box' }} />
                </div>
                <div>
                    <label style={{ fontWeight: 'bold' }}>Youtube ID (ví dụ: 7Y2UKyoDOnI): </label>
                    <input type="text" value={youtubeId} onChange={(e) => setYoutubeId(e.target.value)} required style={{ width: '100%', padding: '10px', borderRadius: '5px', border: '1px solid #ccc', marginTop: '5px', boxSizing: 'border-box' }} />
                </div>
                <div>
                    <label style={{ fontWeight: 'bold' }}>Độ khó: </label>
                    <select value={difficultyLevel} onChange={(e) => setDifficultyLevel(e.target.value)} style={{ width: '100%', padding: '10px', borderRadius: '5px', border: '1px solid #ccc', marginTop: '5px' }}>
                        <option value="Dễ">Dễ</option>
                        <option value="Trung bình">Trung bình</option>
                        <option value="Khó">Khó</option>
                    </select>
                </div>
                <div>
                    <label style={{ fontWeight: 'bold' }}>
                        Phụ đề (SRT hoặc VTT):
                        {previewCount !== null && (
                            <span style={{ marginLeft: '10px', color: '#28a745', fontWeight: 'normal' }}>
                                ✅ Đã nhận diện được {previewCount} dòng phụ đề ({subtitleFormat.toUpperCase()})
                            </span>
                        )}
                    </label>
                    
                    <div style={{ display: 'flex', gap: '10px', marginBottom: '10px', marginTop: '10px' }}>
                        <input 
                            type="file" 
                            accept=".srt,.vtt,.txt" 
                            onChange={handleFileUpload}
                            style={{ flex: 1, padding: '8px', border: '1px solid #ccc', borderRadius: '5px' }}
                        />
                        <button 
                            type="button" 
                            onClick={handleGenerateAI}
                            disabled={generatingAI}
                            style={{ padding: '8px 15px', backgroundColor: '#dc3545', color: 'white', border: 'none', borderRadius: '5px', cursor: 'pointer', fontWeight: 'bold', whiteSpace: 'nowrap' }}
                        >
                            {generatingAI ? "⏳ Đang tải..." : "📥 YouTube"}
                        </button>
                    </div>
                    
                    <small style={{ color: '#666' }}>
                        Hỗ trợ: SRT (00:00:01,500 --&gt; 00:00:03,000) hoặc VTT (00:00:01.500 --&gt; 00:00:03.000)
                    </small>
                    <textarea
                        value={subtitlesText}
                        onChange={handleSubtitleChange}
                        rows={15}
                        style={{ width: '100%', padding: '10px', marginTop: '10px', borderRadius: '5px', border: '1px solid #ccc', fontFamily: 'monospace', fontSize: '12px', boxSizing: 'border-box' }}
                        placeholder={"WEBVTT\n\n00:00:01.500 --> 00:00:03.000\nHello everyone\n\n00:00:03.500 --> 00:00:05.000\nWelcome to the video"}
                    />
                </div>
                <button type="submit" disabled={loading} style={{ padding: '15px', backgroundColor: '#007bff', color: 'white', border: 'none', borderRadius: '5px', cursor: 'pointer', fontSize: '16px', fontWeight: 'bold', marginTop: '10px' }}>
                    {loading ? "Đang xử lý..." : "Lưu Video"}
                </button>
            </form>
        </div>
    );
};

export default AddVideo;
