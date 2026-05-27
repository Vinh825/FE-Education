import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';

const SavedWords = () => {
    const [words, setWords] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState('');
    const navigate = useNavigate();

    const userString = localStorage.getItem('user');
    const user = userString ? JSON.parse(userString) : null;

    // States for adding a new word
    const [isAdding, setIsAdding] = useState(false);
    const [newWord, setNewWord] = useState({ word: '', meaning: '', pronunciation: '', contextSentence: '' });

    // States for editing a word
    const [editingId, setEditingId] = useState(null);
    const [editForm, setEditForm] = useState({ word: '', meaning: '', pronunciation: '', contextSentence: '' });

    useEffect(() => {
        if (!userString) {
            navigate('/login');
            return;
        }
        fetchSavedWords();
    }, [userString, navigate]);

    const fetchSavedWords = async () => {
        setIsLoading(true);
        try {
            const res = await axios.get(`https://localhost:7139/api/savedvocabularies/user/${user.userId}`);
            setWords(res.data);
        } catch (err) {
            console.error("Error fetching saved words:", err);
            setError('Không thể tải danh sách từ vựng.');
        } finally {
            setIsLoading(false);
        }
    };

    const handleAddWord = async (e) => {
        e.preventDefault();
        if (!newWord.word || !newWord.meaning) return;

        try {
            const payload = {
                userId: user.userId,
                word: newWord.word,
                meaning: newWord.meaning,
                pronunciation: newWord.pronunciation,
                contextSentence: newWord.contextSentence
            };
            await axios.post('https://localhost:7139/api/savedvocabularies', payload);
            setNewWord({ word: '', meaning: '', pronunciation: '', contextSentence: '' });
            setIsAdding(false);
            fetchSavedWords();
        } catch (err) {
            console.error("Lỗi khi thêm từ:", err);
            alert("Không thể thêm từ mới.");
        }
    };

    const handleDelete = async (vocabId) => {
        if (!window.confirm("Bạn có chắc muốn xóa từ này khỏi sổ tay?")) return;
        try {
            await axios.delete(`https://localhost:7139/api/savedvocabularies/${vocabId}`);
            setWords(words.filter(w => w.vocabId !== vocabId));
        } catch (err) {
            console.error("Lỗi khi xóa từ:", err);
            alert("Không thể xóa từ này.");
        }
    };

    const startEditing = (wordObj) => {
        setEditingId(wordObj.vocabId);
        setEditForm({
            word: wordObj.word,
            meaning: wordObj.meaning,
            pronunciation: wordObj.pronunciation || '',
            contextSentence: wordObj.contextSentence || ''
        });
    };

    const handleSaveEdit = async (vocabId) => {
        try {
            await axios.put(`https://localhost:7139/api/savedvocabularies/${vocabId}`, editForm);
            setEditingId(null);
            fetchSavedWords();
        } catch (err) {
            console.error("Lỗi khi cập nhật từ:", err);
            alert("Không thể cập nhật thông tin.");
        }
    };

    if (!user) return null;

    const inputStyle = { padding: '8px', border: '1px solid #ccc', borderRadius: '4px', width: '100%', boxSizing: 'border-box' };

    return (
        <div style={{ maxWidth: '900px', margin: '40px auto', padding: '0 20px', fontFamily: 'Arial, sans-serif' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                <button 
                    onClick={() => navigate('/')} 
                    style={{ padding: '8px 16px', backgroundColor: '#f0f0f0', border: '1px solid #ccc', borderRadius: '5px', cursor: 'pointer' }}
                >
                    ⬅ Về Trang Chủ
                </button>
                <h2 style={{ margin: 0, color: '#333' }}>Sổ Tay Từ Vựng</h2>
                <div style={{ fontWeight: 'bold', color: '#555' }}>👤 {user.username}</div>
            </div>

            <div style={{ marginBottom: '20px' }}>
                {!isAdding ? (
                    <button 
                        onClick={() => setIsAdding(true)}
                        style={{ padding: '10px 15px', backgroundColor: '#007bff', color: 'white', border: 'none', borderRadius: '5px', cursor: 'pointer', fontWeight: 'bold' }}
                    >
                        ➕ Thêm từ vựng thủ công
                    </button>
                ) : (
                    <form onSubmit={handleAddWord} style={{ padding: '15px', backgroundColor: '#f8f9fa', border: '1px solid #ddd', borderRadius: '8px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        <h4 style={{ margin: 0 }}>Thêm từ mới</h4>
                        <input style={inputStyle} placeholder="Từ vựng (VD: Apple) *" value={newWord.word} onChange={e => setNewWord({...newWord, word: e.target.value})} required />
                        <input style={inputStyle} placeholder="Nghĩa tiếng Việt (VD: Quả táo) *" value={newWord.meaning} onChange={e => setNewWord({...newWord, meaning: e.target.value})} required />
                        <input style={inputStyle} placeholder="Phiên âm (Tùy chọn)" value={newWord.pronunciation} onChange={e => setNewWord({...newWord, pronunciation: e.target.value})} />
                        <textarea style={{...inputStyle, resize: 'vertical', minHeight: '60px'}} placeholder="Câu ví dụ (Tùy chọn)" value={newWord.contextSentence} onChange={e => setNewWord({...newWord, contextSentence: e.target.value})} />
                        <div style={{ display: 'flex', gap: '10px' }}>
                            <button type="submit" style={{ padding: '8px 15px', backgroundColor: '#28a745', color: 'white', border: 'none', borderRadius: '5px', cursor: 'pointer' }}>Lưu</button>
                            <button type="button" onClick={() => setIsAdding(false)} style={{ padding: '8px 15px', backgroundColor: '#6c757d', color: 'white', border: 'none', borderRadius: '5px', cursor: 'pointer' }}>Hủy</button>
                        </div>
                    </form>
                )}
            </div>

            {isLoading ? (
                <div style={{ textAlign: 'center', padding: '50px' }}>Đang tải danh sách từ vựng...</div>
            ) : error ? (
                <div style={{ textAlign: 'center', color: 'red', padding: '20px' }}>{error}</div>
            ) : words.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '50px', backgroundColor: '#f9f9f9', borderRadius: '10px' }}>
                    <h3 style={{ color: '#666' }}>Sổ tay của bạn đang trống!</h3>
                    <p style={{ color: '#888' }}>Hãy vào xem video và lưu lại các từ mới nhé.</p>
                </div>
            ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
                    {words.map((word) => (
                        <div key={word.vocabId} style={{
                            padding: '20px',
                            backgroundColor: '#fff',
                            border: '1px solid #e0e0e0',
                            borderRadius: '12px',
                            boxShadow: '0 4px 6px rgba(0,0,0,0.05)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '10px',
                            position: 'relative'
                        }}>
                            {editingId === word.vocabId ? (
                                // EDIT MODE
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                    <input style={inputStyle} value={editForm.word} onChange={e => setEditForm({...editForm, word: e.target.value})} placeholder="Từ vựng *" />
                                    <input style={inputStyle} value={editForm.pronunciation} onChange={e => setEditForm({...editForm, pronunciation: e.target.value})} placeholder="Phiên âm" />
                                    <input style={inputStyle} value={editForm.meaning} onChange={e => setEditForm({...editForm, meaning: e.target.value})} placeholder="Nghĩa tiếng Việt *" />
                                    <textarea style={{...inputStyle, resize: 'vertical', minHeight: '50px'}} value={editForm.contextSentence} onChange={e => setEditForm({...editForm, contextSentence: e.target.value})} placeholder="Câu ví dụ" />
                                    <div style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
                                        <button onClick={() => handleSaveEdit(word.vocabId)} style={{ padding: '6px 12px', backgroundColor: '#28a745', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>Lưu thay đổi</button>
                                        <button onClick={() => setEditingId(null)} style={{ padding: '6px 12px', backgroundColor: '#6c757d', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>Hủy</button>
                                    </div>
                                </div>
                            ) : (
                                // VIEW MODE
                                <>
                                    <div style={{ position: 'absolute', top: '15px', right: '15px', display: 'flex', gap: '8px' }}>
                                        <button onClick={() => startEditing(word)} style={{ cursor: 'pointer', background: 'none', border: 'none', color: '#007bff', fontSize: '18px' }} title="Sửa">✏️</button>
                                        <button onClick={() => handleDelete(word.vocabId)} style={{ cursor: 'pointer', background: 'none', border: 'none', color: '#dc3545', fontSize: '18px' }} title="Xóa">🗑️</button>
                                    </div>
                                    
                                    <div style={{ display: 'flex', alignItems: 'baseline', gap: '10px', borderBottom: '1px solid #eee', paddingBottom: '10px', paddingRight: '60px' }}>
                                        <span style={{ fontSize: '24px', fontWeight: 'bold', color: '#0056b3' }}>{word.word}</span>
                                        {word.pronunciation && (
                                            <span style={{ fontSize: '16px', color: '#666' }}>{word.pronunciation}</span>
                                        )}
                                    </div>
                                    
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', paddingTop: '5px' }}>
                                        <div>
                                            <span style={{ fontWeight: 'bold', color: '#28a745', marginRight: '5px' }}>Nghĩa:</span>
                                            <span style={{ fontSize: '18px' }}>{word.meaning}</span>
                                        </div>
                                        
                                        {word.contextSentence && (
                                            <div style={{ backgroundColor: '#f8f9fa', padding: '10px', borderRadius: '6px', fontStyle: 'italic', color: '#555' }}>
                                                " {word.contextSentence} "
                                            </div>
                                        )}

                                        <div style={{ fontSize: '12px', color: '#aaa', marginTop: '10px', display: 'flex', justifyContent: 'space-between' }}>
                                            <span>Lưu lúc: {new Date(word.savedAt).toLocaleString('vi-VN')}</span>
                                        </div>
                                    </div>
                                </>
                            )}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

export default SavedWords;
