const APP_VERSION = '1.0.0';

// DOM Elements
const homeView = document.getElementById('homeView');
const editorView = document.getElementById('editorView');
const notesContainer = document.getElementById('notesContainer');
const emptyState = document.getElementById('emptyState');
const addNoteBtn = document.getElementById('addNoteBtn');
const backBtn = document.getElementById('backBtn');
const noteTitle = document.getElementById('noteTitle');
const noteBody = document.getElementById('noteBody');
const deleteNoteBtn = document.getElementById('deleteNoteBtn');
const pinNoteBtn = document.getElementById('pinNoteBtn');
const viewToggle = document.getElementById('viewToggle');
const saveStatus = document.getElementById('saveStatus');
const colorBtns = document.querySelectorAll('.color-btn');
const toast = document.getElementById('toast');

// Toolbar Elements
const formatToolbar = document.getElementById('formatToolbar');
const formatBtns = document.querySelectorAll('.format-btn');

// State
let notes = JSON.parse(localStorage.getItem('noteflow_notes')) || [];
let currentEditingId = null;
let currentSelectedColor = '#2d2d3a';
let currentIsPinned = false;
let isGridView = localStorage.getItem('noteflow_view') !== 'list';

// Icons
const gridIcon = `<svg class="view-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7"></rect><rect x="14" y="3" width="7" height="7"></rect><rect x="14" y="14" width="7" height="7"></rect><rect x="3" y="14" width="7" height="7"></rect></svg>`;
const listIcon = `<svg class="view-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="8" y1="6" x2="21" y2="6"></line><line x1="8" y1="12" x2="21" y2="12"></line><line x1="8" y1="18" x2="21" y2="18"></line><line x1="3" y1="6" x2="3.01" y2="6"></line><line x1="3" y1="12" x2="3.01" y2="12"></line><line x1="3" y1="18" x2="3.01" y2="18"></line></svg>`;

// Initialize App
function init() {
    // Migrate old #ffffff notes to default dark #2d2d3a
    let needsSave = false;
    notes.forEach(note => {
        if (note.color === '#ffffff') {
            note.color = '#2d2d3a';
            needsSave = true;
        }
    });
    if (needsSave) {
        localStorage.setItem('noteflow_notes', JSON.stringify(notes));
    }
    
    renderNotes();
    updateViewIcon();
    
    if (!isGridView) {
        notesContainer.classList.remove('notes-grid');
        notesContainer.classList.add('notes-list');
    }
    
    registerServiceWorker();
}

function renderNotes() {
    notesContainer.innerHTML = '';
    
    // Sort notes: Pinned first, then by updated date
    const sortedNotes = [...notes].sort((a, b) => {
        if (a.isPinned && !b.isPinned) return -1;
        if (!a.isPinned && b.isPinned) return 1;
        return b.updatedAt - a.updatedAt;
    });

    if (sortedNotes.length === 0) {
        notesContainer.innerHTML = `
            <div style="grid-column: 1/-1; text-align: center; color: var(--text-secondary); margin-top: 2rem;">
                <p>No notes yet. Click + to create one!</p>
            </div>
        `;
        return;
    }
        
    sortedNotes.forEach(note => {
        const card = document.createElement('div');
        card.className = 'note-card';
        card.style.backgroundColor = note.color || '#2d2d3a';
        
        const titlePreview = note.title || 'Untitled';
        const bodyPreviewText = note.body || '';
        
        const pinHtml = note.isPinned ? `
            <div class="pin-indicator">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>
            </div>` : '';
            
        card.innerHTML = `
            ${pinHtml}
            <h3 class="note-preview-title">${titlePreview}</h3>
            <div class="note-preview-content">${bodyPreviewText}</div>
        `;
        
        card.addEventListener('click', () => openEditor(note.id));
        notesContainer.appendChild(card);
    });
}

// Open Editor
function openEditor(id = null) {
    currentEditingId = id;
    
    if (id) {
        const note = notes.find(n => n.id === id);
        noteTitle.value = note.title;
        noteBody.innerHTML = note.body;
        currentSelectedColor = note.color || '#2d2d3a';
        currentIsPinned = note.isPinned || false;
        deleteNoteBtn.classList.remove('hidden');
    } else {
        noteTitle.value = '';
        noteBody.innerHTML = '';
        currentSelectedColor = '#2d2d3a';
        currentIsPinned = false;
        deleteNoteBtn.classList.add('hidden');
    }
    
    updateColorPickerUI();
    document.body.style.backgroundColor = currentSelectedColor;
    
    if (currentIsPinned) {
        pinNoteBtn.style.color = 'var(--accent)';
    } else {
        pinNoteBtn.style.color = '';
    }
    
    // Switch Views
    homeView.classList.add('hidden');
    editorView.classList.remove('hidden');
    pinNoteBtn.classList.remove('hidden');
    window.scrollTo(0, 0);
    
    setTimeout(() => {
        if (!id) noteBody.focus();
    }, 400);
}

// Close Editor
function closeEditor() {
    saveNote();
    editorView.classList.add('hidden');
    homeView.classList.remove('hidden');
    hideToolbar();
    renderNotes();
}

// Save Note
function saveNote() {
    const title = noteTitle.value.trim();
    const bodyHTML = noteBody.innerHTML.trim();
    const bodyText = noteBody.innerText.trim();
    
    if (!title && !bodyText && bodyHTML === '<br>') {
        if (currentEditingId) {
            deleteNoteAction();
        }
        return;
    }
    
    if (currentEditingId) {
        const index = notes.findIndex(n => n.id === currentEditingId);
        if (index !== -1) {
            notes[index] = {
                ...notes[index],
                title,
                body: bodyHTML,
                color: currentSelectedColor,
                isPinned: currentIsPinned,
                updatedAt: Date.now()
            };
        }
    } else {
        const newNote = {
            id: Date.now().toString(),
            title,
            body: bodyHTML,
            color: currentSelectedColor,
            isPinned: currentIsPinned,
            createdAt: Date.now(),
            updatedAt: Date.now()
        };
        notes.push(newNote);
        currentEditingId = newNote.id;
    }
    
    localStorage.setItem('noteflow_notes', JSON.stringify(notes));
    renderNotes();
    
    deleteNoteBtn.classList.remove('hidden');
    showSaveStatus();
}

// Delete Note
function deleteNoteAction() {
    if (currentEditingId) {
        notes = notes.filter(n => n.id !== currentEditingId);
        localStorage.setItem('noteflow_notes', JSON.stringify(notes));
    }
    closeEditor();
}

// Formatting Toolbar Logic
document.addEventListener('selectionchange', () => {
    // Disabled to prevent overlap with native Android text selection options
    /*
    if (editorView.classList.contains('hidden')) {
        hideToolbar();
        return;
    }
    
    const selection = window.getSelection();
    if (!selection.isCollapsed && noteBody.contains(selection.anchorNode)) {
        const range = selection.getRangeAt(0);
        const rect = range.getBoundingClientRect();
        
        const toolbarWidth = 300; // Estimated width
        let top = rect.top - 50;
        let left = rect.left + (rect.width / 2) - (toolbarWidth / 2);
        
        if (top < 60) top = rect.bottom + 10;
        if (left < 10) left = 10;
        if (left + toolbarWidth > window.innerWidth - 10) left = window.innerWidth - toolbarWidth - 10;
        
        formatToolbar.style.top = `${top}px`;
        formatToolbar.style.left = `${left}px`;
        formatToolbar.classList.remove('hidden');
    } else {
        hideToolbar();
    }
    */
});

function hideToolbar() {
    // Toolbar is now static, so we don't need to hide it.
}

formatBtns.forEach(btn => {
    btn.addEventListener('mousedown', (e) => {
        e.preventDefault(); // Prevent losing focus/selection
        const command = btn.dataset.command;
        const selection = window.getSelection();
        
        if (selection.isCollapsed && command !== 'insertDate') return;

        if (['bold', 'italic', 'underline', 'strikeThrough', 'mono', 'spoiler'].includes(command)) {
            const range = selection.getRangeAt(0);
            const parentNode = range.commonAncestorContainer.nodeType === 3 ? range.commonAncestorContainer.parentNode : range.commonAncestorContainer;
            
            let tagToToggle = '';
            if (command === 'bold') tagToToggle = 'B';
            if (command === 'italic') tagToToggle = 'I';
            if (command === 'underline') tagToToggle = 'U';
            if (command === 'strikeThrough') tagToToggle = 'S';
            if (command === 'mono') tagToToggle = 'CODE';
            
            let wrapperClass = command === 'spoiler' ? 'spoiler' : null;

            // Find if there's an existing matching wrapper
            let existingWrapper = null;
            if (wrapperClass) {
                existingWrapper = parentNode.closest('.' + wrapperClass);
            } else if (tagToToggle) {
                existingWrapper = parentNode.closest(tagToToggle);
            }

            if (existingWrapper) {
                // UNWRAP: Remove the formatting tag but keep the text
                const docFrag = document.createDocumentFragment();
                while (existingWrapper.firstChild) {
                    docFrag.appendChild(existingWrapper.firstChild);
                }
                existingWrapper.parentNode.replaceChild(docFrag, existingWrapper);
                
                hideToolbar();
                saveNote();
                return;
            }

            // WRAP: Apply formatting
            const content = range.cloneContents();
            
            // Create a wrapper element
            let wrapper;
            if (command === 'bold') wrapper = document.createElement('b');
            if (command === 'italic') wrapper = document.createElement('i');
            if (command === 'underline') wrapper = document.createElement('u');
            if (command === 'strikeThrough') wrapper = document.createElement('s');
            if (command === 'mono') wrapper = document.createElement('code');
            if (command === 'spoiler') {
                wrapper = document.createElement('span');
                wrapper.className = 'spoiler';
            }
            
            wrapper.appendChild(content);
            
            // Replace selection with wrapped content
            range.deleteContents();
            range.insertNode(wrapper);
            
            // Insert a zero-width space OUTSIDE the wrapper to break out of formatting
            const zws = document.createTextNode('\u200B');
            
            // Insert it after the wrapper
            if (wrapper.nextSibling) {
                wrapper.parentNode.insertBefore(zws, wrapper.nextSibling);
            } else {
                wrapper.parentNode.appendChild(zws);
            }
            
            // Move cursor to the zero-width space
            selection.removeAllRanges();
            const newRange = document.createRange();
            newRange.setStart(zws, 1);
            newRange.collapse(true);
            selection.addRange(newRange);
            
        } else if (command === 'fontSizeUp' || command === 'fontSizeDown') {
            const range = selection.getRangeAt(0);
            const content = range.cloneContents();
            
            const span = document.createElement('span');
            span.style.fontSize = command === 'fontSizeUp' ? '1.2em' : '0.8em';
            span.appendChild(content);
            
            range.deleteContents();
            range.insertNode(span);
            
            // Re-select the wrapped text so they can click repeatedly
            selection.removeAllRanges();
            const newRange = document.createRange();
            newRange.selectNodeContents(span);
            selection.addRange(newRange);
            
            saveNote();
            return; // Prevent hiding the toolbar so they can click again
            
        } else if (command === 'checkbox') {
            const range = selection.getRangeAt(0);
            let text = selection.toString() || 'Task';
            
            // To prevent putting block elements inside a span improperly, we can use a container
            const container = document.createElement('div');
            container.innerHTML = `<input type="checkbox" class="todo-checkbox"><span class="todo-text">${text}</span>`;
            
            range.deleteContents();
            range.insertNode(container);
            
            const zws = document.createTextNode('\u200B');
            container.parentNode.insertBefore(zws, container.nextSibling);
            
            selection.removeAllRanges();
            const newRange = document.createRange();
            newRange.setStart(zws, 1);
            newRange.collapse(true);
            selection.addRange(newRange);

        } else if (command === 'formatBlock') {
            document.execCommand('formatBlock', false, btn.dataset.value);
        } else if (command === 'insertDate') {
            const dateStr = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
            document.execCommand('insertHTML', false, dateStr);
        }
        
        hideToolbar();
        saveNote();
    });
});

// Interactive Spoilers & Links inside editor
noteBody.addEventListener('click', (e) => {
    if (e.target.tagName === 'A' && !e.target.isContentEditable) {
        window.open(e.target.href, '_blank');
    }
});

// -----------------------------------------
// TEMPLATE SYSTEM
// -----------------------------------------
const templateBtn = document.getElementById('templateBtn');
const templateModal = document.getElementById('templateModal');
const closeTemplateModal = document.getElementById('closeTemplateModal');
const langOptions = document.querySelectorAll('.lang-option');
let templateLang = 'bn'; // default Bangla

templateBtn.addEventListener('click', () => {
    templateModal.classList.remove('hidden');
});

closeTemplateModal.addEventListener('click', () => {
    templateModal.classList.add('hidden');
});

langOptions.forEach(opt => {
    opt.addEventListener('click', () => {
        langOptions.forEach(o => o.classList.remove('active'));
        opt.classList.add('active');
        templateLang = opt.dataset.lang;
        
        // Toggle text in modal
        document.querySelectorAll('.template-card').forEach(card => {
            if (templateLang === 'bn') {
                card.querySelector('.bn-text').classList.remove('hidden');
                card.querySelector('.en-text').classList.add('hidden');
            } else {
                card.querySelector('.bn-text').classList.add('hidden');
                card.querySelector('.en-text').classList.remove('hidden');
            }
        });
    });
});

document.querySelectorAll('.template-card').forEach(card => {
    card.addEventListener('click', () => {
        const type = card.dataset.template;
        let html = '';
        
        if (type === 'shop') {
            const title = templateLang === 'bn' ? 'দোকানের হিসাব' : 'Shop Ledger';
            const col1 = templateLang === 'bn' ? 'নাম / বিবরণ' : 'Name / Description';
            const col2 = templateLang === 'bn' ? 'টাকা' : 'Amount';
            const btnTxt = templateLang === 'bn' ? 'মোট হিসাব' : 'Total';
            const addBtnTxt = templateLang === 'bn' ? 'নতুন লাইন' : 'Add Row';
            const clearTxt = templateLang === 'bn' ? 'ক্লিয়ার' : 'Clear';
            html = `
            <div class="template-sheet dokan-hisab" contenteditable="false">
                <h2 contenteditable="true" class="template-headline" data-placeholder="Headline">${title}</h2>
                <div class="sheet-grid">
                    <div class="sheet-row header">
                        <div class="sheet-cell">${col1}</div>
                        <div class="sheet-cell numeric">${col2}</div>
                    </div>
                    <div class="sheet-row row-data">
                        <div class="sheet-cell" contenteditable="true"></div>
                        <div class="sheet-cell numeric amount-col" contenteditable="true"></div>
                    </div>
                </div>
                <div class="template-actions">
                    <div class="left-actions">
                        <button class="calc-total-btn" contenteditable="false">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="4" width="16" height="16" rx="2" ry="2"></rect><line x1="8" y1="10" x2="16" y2="10"></line><line x1="8" y1="14" x2="16" y2="14"></line><line x1="8" y1="6" x2="8" y2="6"></line></svg>
                            ${btnTxt}
                        </button>
                        <span class="total-display" contenteditable="false">৳ 0</span>
                    </div>
                    <div class="right-actions">
                        <button class="add-row-btn" contenteditable="false" title="Add Row">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                            ${addBtnTxt}
                        </button>
                        <button class="clear-btn clear-data-btn" contenteditable="false" title="Clear Data">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                            ${clearTxt}
                        </button>
                    </div>
                </div>
            </div><br><br>`;
        } else if (type === 'expense') {
            const title = templateLang === 'bn' ? 'খরচের হিসাব' : 'Expense Tracker';
            const col1 = templateLang === 'bn' ? 'তারিখ' : 'Date';
            const col2 = templateLang === 'bn' ? 'বিবরণ' : 'Item';
            const col3 = templateLang === 'bn' ? 'খরচ' : 'Cost';
            const btnTxt = templateLang === 'bn' ? 'মোট খরচ' : 'Total';
            const addBtnTxt = templateLang === 'bn' ? 'নতুন লাইন' : 'Add Row';
            const clearTxt = templateLang === 'bn' ? 'ক্লিয়ার' : 'Clear';
            html = `
            <div class="template-sheet dokan-hisab" contenteditable="false">
                <h2 contenteditable="true" class="template-headline" data-placeholder="Headline">${title}</h2>
                <div class="sheet-grid">
                    <div class="sheet-row header">
                        <div class="sheet-cell">${col1}</div>
                        <div class="sheet-cell">${col2}</div>
                        <div class="sheet-cell numeric">${col3}</div>
                    </div>
                    <div class="sheet-row row-data">
                        <div class="sheet-cell date-col" contenteditable="true"></div>
                        <div class="sheet-cell" contenteditable="true"></div>
                        <div class="sheet-cell numeric amount-col" contenteditable="true"></div>
                    </div>
                </div>
                <div class="template-actions">
                    <div class="left-actions">
                        <button class="calc-total-btn" contenteditable="false">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="4" width="16" height="16" rx="2" ry="2"></rect><line x1="8" y1="10" x2="16" y2="10"></line><line x1="8" y1="14" x2="16" y2="14"></line><line x1="8" y1="6" x2="8" y2="6"></line></svg>
                            ${btnTxt}
                        </button>
                        <span class="total-display" contenteditable="false">৳ 0</span>
                    </div>
                    <div class="right-actions">
                        <button class="add-row-btn" contenteditable="false" title="Add Row">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                            ${addBtnTxt}
                        </button>
                        <button class="clear-btn clear-data-btn" contenteditable="false" title="Clear Data">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                            ${clearTxt}
                        </button>
                    </div>
                </div>
            </div><br><br>`;
        } else if (type === 'todo') {
            const title = templateLang === 'bn' ? 'কাজের তালিকা' : 'Task List';
            const col1 = templateLang === 'bn' ? 'কাজ' : 'Task';
            const col2 = templateLang === 'bn' ? 'সময়' : 'Deadline';
            const addBtnTxt = templateLang === 'bn' ? 'নতুন কাজ' : 'Add Task';
            const clearTxt = templateLang === 'bn' ? 'ক্লিয়ার' : 'Clear';
            html = `
            <div class="template-sheet dokan-hisab" contenteditable="false">
                <h2 contenteditable="true" class="template-headline" data-placeholder="Headline">${title}</h2>
                <div class="sheet-grid">
                    <div class="sheet-row header">
                        <div class="sheet-cell" style="flex: 0.2; text-align:center;">Status</div>
                        <div class="sheet-cell" style="flex: 2">${col1}</div>
                        <div class="sheet-cell">${col2}</div>
                    </div>
                    <div class="sheet-row row-data">
                        <div class="sheet-cell" style="flex: 0.2; text-align:center;"><input type="checkbox" class="todo-checkbox"></div>
                        <div class="sheet-cell" style="flex: 2" contenteditable="true"></div>
                        <div class="sheet-cell date-col" contenteditable="true"></div>
                    </div>
                </div>
                <div class="template-actions" style="justify-content: flex-end;">
                    <div class="right-actions">
                        <button class="add-row-btn" contenteditable="false" title="Add Row">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                            ${addBtnTxt}
                        </button>
                        <button class="clear-btn clear-data-btn" contenteditable="false" title="Clear Data">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                            ${clearTxt}
                        </button>
                    </div>
                </div>
            </div><br><br>`;
        }
        
        currentEditingId = null;
        currentIsPinned = false;
        pinNoteBtn.style.color = '';
        pinNoteBtn.classList.remove('hidden');
        
        noteTitle.value = templateLang === 'bn' ? 'নতুন হিসাব' : 'New List';
        noteBody.innerHTML = html;
        currentSelectedColor = '#2d2d3a';
        document.body.style.backgroundColor = '#2d2d3a';
        saveNote();
        
        templateModal.classList.add('hidden');
        homeView.classList.add('hidden');
        editorView.classList.remove('hidden');
        deleteNoteBtn.classList.remove('hidden');
    });
});
function cloneTemplateRow(row) {
    const newRow = row.cloneNode(true);
    // Clear contents of contenteditable cells, except date columns
    newRow.querySelectorAll('.sheet-cell[contenteditable="true"]').forEach(cell => {
        if (!cell.classList.contains('date-col')) {
            cell.innerHTML = '';
        }
    });
    // Clear checkboxes if any
    newRow.querySelectorAll('input[type="checkbox"]').forEach(cb => {
        cb.checked = false;
        cb.removeAttribute('checked');
    });
    
    row.parentNode.insertBefore(newRow, row.nextSibling);
    
    // Focus first empty editable cell in the new row
    const editableCells = newRow.querySelectorAll('.sheet-cell[contenteditable="true"]');
    for (let cell of editableCells) {
        if (!cell.classList.contains('date-col')) {
            cell.focus();
            break;
        }
    }
    saveNote();
}

// Keydown handler for template protection and row cloning
noteBody.addEventListener('keydown', (e) => {
    // Protect template structure
    if (e.target.classList && e.target.classList.contains('sheet-cell')) {
        // Ctrl+A intercept
        if (e.ctrlKey && e.key.toLowerCase() === 'a') {
            e.preventDefault();
            const range = document.createRange();
            range.selectNodeContents(e.target);
            const sel = window.getSelection();
            sel.removeAllRanges();
            sel.addRange(range);
            return;
        }
    }
    
    // Intercept Backspace/Delete to prevent deleting .template-sheet
    if (e.key === 'Backspace' || e.key === 'Delete') {
        const selection = window.getSelection();
        if (!selection.isCollapsed) {
            const range = selection.getRangeAt(0);
            if (range.commonAncestorContainer.nodeType === 1 && range.commonAncestorContainer.querySelector('.template-sheet')) {
                e.preventDefault();
                showToast("Template structure cannot be deleted. Use Clear Data checkbox instead.");
                return;
            }
        }
    }

    // Auto-add new row when pressing Enter in a template row
    if (e.key === 'Enter') {
        const row = e.target.closest('.row-data');
        if (row && e.target.classList.contains('sheet-cell')) {
            e.preventDefault(); // Stop normal Enter behavior
            cloneTemplateRow(row);
        }
    }
});

// Delegate click events for template actions
noteBody.addEventListener('click', (e) => {
    // Check if clicked the Total button
    if (e.target.classList.contains('calc-total-btn')) {
        const sheet = e.target.closest('.template-sheet');
        if (!sheet) return;
        
        const amountCols = sheet.querySelectorAll('.amount-col');
        let total = 0;
        
        amountCols.forEach(col => {
            // Convert to English numerals in case they typed Bengali numbers
            let textVal = col.innerText.replace(/[০-৯]/g, d => '০১২৩৪৫৬৭৮৯'.indexOf(d)).trim();
            // Remove any commas or spaces
            textVal = textVal.replace(/,/g, '');
            
            // Detect math expression
            if (/[0-9]+[\+\-\*\/][0-9]+/.test(textVal)) {
                try {
                    // Safe evaluate
                    const cleanExpr = textVal.replace(/[^0-9\+\-\*\/\.]/g, '');
                    const result = new Function('return ' + cleanExpr)();
                    if (!isNaN(result)) {
                        // Update the cell
                        col.innerText = result;
                        textVal = result.toString();
                    }
                } catch (err) { }
            }
            
            const val = parseFloat(textVal);
            if (!isNaN(val)) {
                total += val;
            }
        });
        
        const display = sheet.querySelector('.total-display');
        if (display) {
            display.innerText = '৳ ' + total.toLocaleString();
        }
        saveNote();
    }
    
    // Clear Data Button click handler
    const clearBtn = e.target.closest('.clear-data-btn');
    if (clearBtn) {
        if (confirm(templateLang === 'bn' ? 'সব ডেটা মুছে ফেলতে চান?' : 'Clear all data?')) {
            const sheet = clearBtn.closest('.template-sheet');
            if (sheet) {
                // Get all data rows
                const rows = sheet.querySelectorAll('.row-data');
                if (rows.length > 0) {
                    // Clear the first row's cells
                    rows[0].querySelectorAll('.sheet-cell[contenteditable="true"]').forEach(cell => {
                        cell.innerHTML = '';
                    });
                    rows[0].querySelectorAll('input[type="checkbox"]').forEach(cb => {
                        cb.checked = false;
                        cb.removeAttribute('checked');
                    });
                    
                    // Remove all other rows
                    for (let i = 1; i < rows.length; i++) {
                        rows[i].remove();
                    }
                }
                
                // Reset total
                const display = sheet.querySelector('.total-display');
                if (display) {
                    display.innerText = '৳ 0';
                }
                saveNote();
            }
        }
    }
    
    // Add Row button
    const addRowBtn = e.target.closest('.add-row-btn');
    if (addRowBtn) {
        const sheet = addRowBtn.closest('.template-sheet');
        if (sheet) {
            const rows = sheet.querySelectorAll('.row-data');
            if (rows.length > 0) {
                const lastRow = rows[rows.length - 1];
                cloneTemplateRow(lastRow);
            }
        }
    }
});

// Handle Pin Note
pinNoteBtn.addEventListener('click', () => {
    currentIsPinned = !currentIsPinned;
    if (currentIsPinned) {
        pinNoteBtn.style.color = 'var(--accent)';
    } else {
        pinNoteBtn.style.color = '';
    }
    saveNote();
});

// Sync Checkbox & Clear action
noteBody.addEventListener('change', (e) => {
    if (e.target.classList.contains('todo-checkbox')) {
        if (e.target.checked) {
            e.target.setAttribute('checked', 'true');
        } else {
            e.target.removeAttribute('checked');
        }
        saveNote();
    }
});

// Free-form Canvas Click Logic (Click anywhere to type)
const editorContainer = document.getElementById('editorContent');
editorContainer.addEventListener('mousedown', (e) => {
    // Only trigger if clicking empty space (noteBody itself or the container)
    if (e.target !== noteBody && e.target !== editorContainer) return;
    
    // Let the native click resolve, then adjust cursor
    setTimeout(() => {
        const selection = window.getSelection();
        if (!selection.rangeCount) return;
        const range = selection.getRangeAt(0);
        
        // Inject a temporary span to find exact native cursor position
        const tempSpan = document.createElement('span');
        tempSpan.innerHTML = '&#8203;';
        range.insertNode(tempSpan);
        const rect = tempSpan.getBoundingClientRect();
        const bodyRect = noteBody.getBoundingClientRect();
        tempSpan.remove(); // cleanup immediately
        
        const clickY = e.clientY;
        const clickX = e.clientX;
        
        // If user clicked significantly below the current cursor
        if (clickY > rect.bottom + 15) {
            const lineHt = parseInt(window.getComputedStyle(noteBody).lineHeight) || 28;
            let linesNeeded = Math.round((clickY - rect.bottom) / lineHt);
            if (linesNeeded > 50) linesNeeded = 50; // sanity limit
            
            let lastNode;
            for (let i = 0; i < linesNeeded; i++) {
                lastNode = document.createElement('div');
                lastNode.innerHTML = '<br>';
                noteBody.appendChild(lastNode);
            }
            
            // Add horizontal spaces if they clicked to the right
            const diffX = clickX - bodyRect.left;
            if (diffX > 20 && lastNode) {
                const spacesNeeded = Math.floor(diffX / 8.5); // Approx width of a space
                lastNode.innerHTML = '\u00A0'.repeat(spacesNeeded);
            }
            
            // Move cursor
            selection.removeAllRanges();
            const newRange = document.createRange();
            if (lastNode && lastNode.firstChild && lastNode.firstChild.nodeType === 3) {
                newRange.setStartAfter(lastNode.firstChild);
            } else if (lastNode) {
                newRange.selectNodeContents(lastNode);
            }
            newRange.collapse(false);
            selection.addRange(newRange);
            saveNote();
            
        // If user clicked significantly to the right of the current line
        } else if (clickX > rect.right + 20) {
            const spacesNeeded = Math.floor((clickX - rect.right) / 8.5);
            const textNode = document.createTextNode('\u00A0'.repeat(spacesNeeded));
            
            const curRange = selection.getRangeAt(0);
            curRange.insertNode(textNode);
            
            selection.removeAllRanges();
            const newRange = document.createRange();
            newRange.setStartAfter(textNode);
            newRange.collapse(true);
            selection.addRange(newRange);
            saveNote();
        }
    }, 10);
});

// Sync Checkbox state to HTML so it saves
noteBody.addEventListener('change', (e) => {
    if (e.target.classList.contains('todo-checkbox')) {
        if (e.target.checked) {
            e.target.setAttribute('checked', 'checked');
        } else {
            e.target.removeAttribute('checked');
        }
        saveNote();
    }
});

// Auto-linking & Smart Calculator
noteBody.addEventListener('keydown', (e) => {
    // Smart Calculator on Enter
    if (e.key === 'Enter') {
        const selection = window.getSelection();
        if (selection.isCollapsed && selection.anchorNode.nodeType === Node.TEXT_NODE) {
            const text = selection.anchorNode.textContent;
            const offset = selection.anchorOffset;
            const textUpToCursor = text.substring(0, offset);
            
            // Regex for basic math: numbers and operators (+ - * /)
            const mathRegex = /(?:^|\s)([0-9]+(?:\.[0-9]+)?(?:\s*[\+\-\*\/]\s*[0-9]+(?:\.[0-9]+)?)+)\s*$/;
            const match = textUpToCursor.match(mathRegex);
            
            if (match) {
                e.preventDefault();
                const expression = match[1];
                try {
                    // Safe evaluation
                    const cleanExpr = expression.replace(/[^0-9\+\-\*\/\.]/g, '');
                    const result = new Function('return ' + cleanExpr)();
                    
                    // Format output
                    const formatted = ` = ${result}\n`;
                    document.execCommand('insertText', false, formatted);
                } catch (err) {
                    console.error('Math evaluation failed', err);
                    document.execCommand('insertLineBreak');
                }
                return;
            }
        }
        
        // Ensure Enter creates a new line properly in contenteditable
        // e.preventDefault();
        // document.execCommand('insertLineBreak');
    } 
    
    // Auto Linking on Space
    else if (e.key === ' ' || e.key === 'Spacebar') {
        const selection = window.getSelection();
        if (selection.isCollapsed && selection.anchorNode.nodeType === Node.TEXT_NODE) {
            const text = selection.anchorNode.textContent;
            const offset = selection.anchorOffset;
            const textUpToCursor = text.substring(0, offset);
            
            const words = textUpToCursor.split(/\s/);
            const lastWord = words[words.length - 1];
            
            if (/^https?:\/\/[^\s]+$/.test(lastWord)) {
                e.preventDefault();
                
                const range = selection.getRangeAt(0);
                range.setStart(selection.anchorNode, offset - lastWord.length);
                range.setEnd(selection.anchorNode, offset);
                
                document.execCommand('createLink', false, lastWord);
                
                // Unselect and add space
                selection.collapseToEnd();
                document.execCommand('insertText', false, ' ');
            }
        }
    }
});

// UI Helpers
function showSaveStatus() {
    saveStatus.classList.add('show');
    setTimeout(() => {
        saveStatus.classList.remove('show');
    }, 2000);
}

function updateColorPickerUI() {
    colorBtns.forEach(btn => {
        if (btn.dataset.color === currentSelectedColor) {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });
}

function showToast(message) {
    toast.textContent = message;
    toast.classList.remove('hidden');
    setTimeout(() => {
        toast.classList.add('hidden');
    }, 4000);
}

function updateViewIcon() {
    viewToggle.innerHTML = isGridView ? listIcon : gridIcon;
}

// Event Listeners
addNoteBtn.addEventListener('click', () => openEditor());
backBtn.addEventListener('click', closeEditor);
deleteNoteBtn.addEventListener('click', deleteNoteAction);

viewToggle.addEventListener('click', () => {
    isGridView = !isGridView;
    localStorage.setItem('noteflow_view', isGridView ? 'grid' : 'list');
    
    updateViewIcon();
    
    if (isGridView) {
        notesContainer.classList.remove('notes-list');
        notesContainer.classList.add('notes-grid');
    } else {
        notesContainer.classList.remove('notes-grid');
        notesContainer.classList.add('notes-list');
    }
});

let saveTimeout;
const handleInput = () => {
    clearTimeout(saveTimeout);
    saveTimeout = setTimeout(saveNote, 1000);
};

noteTitle.addEventListener('input', handleInput);
noteBody.addEventListener('input', handleInput);

// Handle URL Paste to auto-linkify
noteBody.addEventListener('paste', (e) => {
    let paste = (e.clipboardData || window.clipboardData).getData('text');
    const hasUrl = /(https?:\/\/[^\s]+)/i.test(paste);
    
    if (hasUrl) {
        e.preventDefault();
        let htmlPaste = paste
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/(https?:\/\/[^\s]+)/gi, '<a href="$1" target="_blank" contenteditable="false" style="color: #60a5fa; text-decoration: underline;">$1</a>')
            .replace(/\n/g, '<br>');
        document.execCommand('insertHTML', false, htmlPaste);
    }
});

colorBtns.forEach(btn => {
    btn.addEventListener('click', (e) => {
        currentSelectedColor = e.target.dataset.color;
        editorView.style.backgroundColor = currentSelectedColor;
        updateColorPickerUI();
        saveNote();
    });
});

// PWA Service Worker Registration
function registerServiceWorker() {
    if ('serviceWorker' in navigator) {
        window.addEventListener('load', () => {
            navigator.serviceWorker.register('/sw.js')
                .then(registration => {
                    registration.addEventListener('updatefound', () => {
                        const newWorker = registration.installing;
                        newWorker.addEventListener('statechange', () => {
                            if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                                showToast('New version available! Refreshing to update...');
                                setTimeout(() => window.location.reload(), 2000);
                            }
                        });
                    });
                });
        });
        
        navigator.serviceWorker.addEventListener('message', event => {
            if (event.data && event.data.type === 'OFFLINE_READY') {
                showToast('App is ready for offline use');
            }
        });
    }
}

init();
