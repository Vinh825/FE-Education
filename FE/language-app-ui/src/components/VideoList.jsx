import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';

const VideoList = () => {
    const [videos, setVideos] = useState([]);
    const navigate = useNavigate();

    // Gọi API lấy danh sách toàn bộ Video từ Backend
    useEffect(() => {
        const fetchVideos = async () => {
            try {
                const response = await axios.get('https://localhost:7139/api/videos');
                setVideos(response.data);
            } catch (error) {
                console.error("Lỗi khi lấy danh sách video:", error);
            }
        };
        fetchVideos();
    }, []);

    // Hàm xử lý khi người dùng bấm vào 1 video
    const handlePlayVideo = (videoId, youtubeId) => {
        // Chuyển hướng sang trang study, đồng thời mang theo youtubeId đi cùng
        navigate(`/study/${videoId}`, { state: { youtubeId: youtubeId } });
    };

    const handleDeleteVideo = async (e, videoId) => {
        e.stopPropagation();
        if (window.confirm("Bạn có chắc chắn muốn xóa video này không?")) {
            try {
                await axios.delete(`https://localhost:7139/api/videos/${videoId}`);
                setVideos(videos.filter(v => v.videoId !== videoId));
            } catch (error) {
                console.error("Lỗi khi xóa video:", error);
                alert("Đã xảy ra lỗi khi xóa video!");
            }
        }
    };

    return (
        <div style={{ maxWidth: '800px', margin: '0 auto', padding: '20px', fontFamily: 'Arial' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                <h1 style={{ margin: 0 }}>Chọn bài học hôm nay</h1>
                <button
                    onClick={() => navigate('/add-video')}
                    style={{ padding: '10px 15px', backgroundColor: '#28a745', color: 'white', border: 'none', borderRadius: '5px', cursor: 'pointer', fontWeight: 'bold' }}
                >
                    + Thêm Video Mới
                </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
                {videos.map((video) => (
                    <div
                        key={video.videoId}
                        style={{
                            border: '1px solid #ddd', padding: '15px', borderRadius: '8px',
                            cursor: 'pointer', backgroundColor: '#f9f9f9', textAlign: 'center'
                        }}
                        onClick={() => handlePlayVideo(video.videoId, video.youtubeId)}
                    >
                        {/* Hiển thị ảnh bìa (thumbnail) của YouTube */}
                        <img
                            src={`https://img.youtube.com/vi/${video.youtubeId}/hqdefault.jpg`}
                            alt={video.title}
                            style={{ width: '100%', borderRadius: '8px' }}
                        />
                        <h3 style={{ fontSize: '18px', marginTop: '10px' }}>{video.title}</h3>
                        <p style={{ color: '#666' }}>Độ khó: {video.difficultyLevel} | {video.duration} giây</p>
                        <div style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
                            <button
                                onClick={(e) => {
                                    e.stopPropagation();
                                    navigate(`/dictation/${video.videoId}`, { state: { youtubeId: video.youtubeId } });
                                }}
                                style={{
                                    flex: 1, padding: '8px 12px', backgroundColor: '#FFE234', color: '#000',
                                    border: 'none', borderRadius: '5px', cursor: 'pointer',
                                    fontWeight: 'bold'
                                }}
                            >
                                Chép chính tả
                            </button>
                            <button
                                onClick={(e) => handleDeleteVideo(e, video.videoId)}
                                style={{
                                    flex: 1, padding: '8px 12px', backgroundColor: '#dc3545', color: 'white',
                                    border: 'none', borderRadius: '5px', cursor: 'pointer',
                                    fontWeight: 'bold'
                                }}
                            >
                                Xóa Video
                            </button>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};

export default VideoList;