/* ==========================================================================
   BigQuery Release Notes Explorer Core Logic (Vanilla JS)
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
    // State management
    let releaseEntries = [];
    let selectedUpdates = new Map(); // Map of uniqueId -> {text, date, link}
    let currentFilter = 'all';
    let searchQuery = '';

    // DOM Elements
    const feedContainer = document.getElementById('feed-container');
    const loadingState = document.getElementById('loading-state');
    const errorState = document.getElementById('error-state');
    const errorMessage = document.getElementById('error-message');
    const emptyState = document.getElementById('empty-state');
    const lastUpdatedTime = document.getElementById('last-updated-time');
    const refreshBtn = document.getElementById('refresh-btn');
    const retryBtn = document.getElementById('retry-btn');
    const resetFiltersBtn = document.getElementById('reset-filters-btn');
    const searchInput = document.getElementById('search-input');
    const clearSearchBtn = document.getElementById('clear-search');
    const statsCounter = document.getElementById('stats-counter');
    const tabBtns = document.querySelectorAll('.tab-btn');
    const exportCsvBtn = document.getElementById('export-csv-btn');
    
    // Tweet Drawer Elements
    const tweetDrawer = document.getElementById('tweet-drawer');
    const tweetComposer = document.getElementById('tweet-composer');
    const charCounter = document.getElementById('char-counter');
    const composerWarning = document.getElementById('composer-warning');
    const selectedItemsBadge = document.getElementById('selected-items-badge');
    const tweetSubmitBtn = document.getElementById('tweet-submit-btn');
    const clearSelectionsBtn = document.getElementById('clear-selections-btn');
    const closeDrawerBtn = document.getElementById('close-drawer-btn');
    
    // Selection popover
    const floatingTweetBtn = document.getElementById('floating-tweet-selection-btn');

    // Initialize API request
    fetchReleaseNotes();

    // Event Listeners
    exportCsvBtn.addEventListener('click', exportToCSV);
    refreshBtn.addEventListener('click', () => {
        if (!refreshBtn.classList.contains('spinning')) {
            fetchReleaseNotes();
        }
    });

    retryBtn.addEventListener('click', fetchReleaseNotes);
    resetFiltersBtn.addEventListener('click', resetFilters);

    // Search functionality
    searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value.toLowerCase().trim();
        clearSearchBtn.style.display = searchQuery.length > 0 ? 'block' : 'none';
        applyFiltersAndSearch();
    });

    clearSearchBtn.addEventListener('click', () => {
        searchInput.value = '';
        searchQuery = '';
        clearSearchBtn.style.display = 'none';
        applyFiltersAndSearch();
        searchInput.focus();
    });

    // Tab Filters
    tabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            tabBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentFilter = btn.dataset.filter;
            applyFiltersAndSearch();
        });
    });

    // Tweet Drawer events
    closeDrawerBtn.addEventListener('click', () => {
        tweetDrawer.classList.remove('active');
    });

    clearSelectionsBtn.addEventListener('click', () => {
        clearAllSelections();
    });

    tweetComposer.addEventListener('input', updateCharCounter);

    tweetSubmitBtn.addEventListener('click', () => {
        const text = tweetComposer.value.trim();
        if (text) {
            shareOnTwitter(text);
        }
    });

    // Floating text selection tweeting
    document.addEventListener('mouseup', handleTextSelection);
    floatingTweetBtn.addEventListener('mousedown', handleFloatingBtnClick);

    // Fetch feed from Flask server
    function fetchReleaseNotes() {
        showState('loading');
        refreshBtn.classList.add('spinning');

        fetch('/api/notes')
            .then(res => res.json())
            .then(data => {
                refreshBtn.classList.remove('spinning');
                if (data.success && data.entries && data.entries.length > 0) {
                    releaseEntries = data.entries;
                    renderFeed();
                    updateSyncTime();
                    showState('feed');
                    showToast('Release notes loaded successfully');
                } else {
                    const errMsg = data.error || 'The feed returned empty entries.';
                    throw new Error(errMsg);
                }
            })
            .catch(err => {
                refreshBtn.classList.remove('spinning');
                errorMessage.textContent = err.message || 'Unable to connect to the feed endpoint.';
                showState('error');
                showToast('Error loading release notes');
            });
    }

    // Update synced at label
    function updateSyncTime() {
        const now = new Date();
        const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        lastUpdatedTime.textContent = `Synced today at ${timeStr}`;
    }

    // Render the updates feed
    function renderFeed() {
        feedContainer.innerHTML = '';
        
        if (releaseEntries.length === 0) {
            showState('empty');
            return;
        }

        // Loop over each feed entry (grouped by Date)
        releaseEntries.forEach((entry, entryIdx) => {
            const card = document.createElement('article');
            card.className = 'release-card';
            card.id = `card-${entryIdx}`;
            
            // Format Date String from Title
            const formattedDate = entry.title; 
            
            // Header HTML
            let headerHTML = `
                <div class="card-header">
                    <div class="card-title-area">
                        <h2 class="release-date">${formattedDate}</h2>
                        <span class="feed-badge">BigQuery</span>
                    </div>
                    <div class="card-actions">
                        <button class="btn-card-action btn-card-copy" data-date="${formattedDate}" data-idx="${entryIdx}">
                            <svg class="btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                            </svg>
                            <span>Copy Text</span>
                        </button>
                        <button class="btn-card-action btn-card-tweet" data-date="${formattedDate}" data-link="${entry.link}">
                            <svg class="btn-icon" viewBox="0 0 24 24" fill="currentColor">
                                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                            </svg>
                            <span>Share Release</span>
                        </button>
                    </div>
                </div>
            `;
            
            // Parse updates grouped by headings
            const bodyHTML = document.createElement('div');
            bodyHTML.className = 'card-body';
            
            const parsedGroups = parseHtmlContent(entry.content, formattedDate, entry.link);
            
            if (parsedGroups.length === 0) {
                // If parsing yielded nothing, fallback to raw HTML injection
                const rawDiv = document.createElement('div');
                rawDiv.className = 'raw-content';
                rawDiv.innerHTML = entry.content;
                bodyHTML.appendChild(rawDiv);
            } else {
                parsedGroups.forEach(group => {
                    bodyHTML.appendChild(group);
                });
            }
            
            card.innerHTML = headerHTML;
            card.appendChild(bodyHTML);
            feedContainer.appendChild(card);

            // Set up full release copy button listener
            card.querySelector('.btn-card-copy').addEventListener('click', (e) => {
                const button = e.currentTarget;
                const cardIdx = button.dataset.idx;
                const entryData = releaseEntries[cardIdx];
                
                const tempDiv = document.createElement('div');
                tempDiv.innerHTML = entryData.content;
                
                let textContent = `BigQuery Release Notes (${entryData.title})\n`;
                textContent += `Link: ${entryData.link}\n`;
                textContent += `========================================\n\n`;
                
                Array.from(tempDiv.childNodes).forEach(node => {
                    if (node.nodeType === Node.ELEMENT_NODE) {
                        const tag = node.tagName.toUpperCase();
                        if (tag === 'H3' || tag === 'H2' || tag === 'H4') {
                            textContent += `[${node.textContent.trim().toUpperCase()}]\n`;
                        } else if (tag === 'P') {
                            textContent += `${node.textContent.trim()}\n\n`;
                        } else if (tag === 'UL' || tag === 'OL') {
                            Array.from(node.querySelectorAll('li')).forEach(li => {
                                textContent += `• ${li.textContent.trim()}\n`;
                            });
                            textContent += `\n`;
                        }
                    }
                });

                navigator.clipboard.writeText(textContent.trim())
                    .then(() => {
                        button.classList.add('copied');
                        const originalHTML = button.innerHTML;
                        button.innerHTML = `
                            <svg class="btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                <polyline points="20 6 9 17 4 12"></polyline>
                            </svg>
                            <span>Copied!</span>
                        `;
                        showToast('Release notes copied to clipboard!');
                        
                        setTimeout(() => {
                            button.classList.remove('copied');
                            button.innerHTML = originalHTML;
                        }, 2000);
                    })
                    .catch(err => {
                        showToast('Failed to copy text: ' + err);
                    });
            });

            // Set up full release share button listener
            card.querySelector('.btn-card-tweet').addEventListener('click', (e) => {
                const button = e.currentTarget;
                const releaseDate = button.dataset.date;
                const releaseLink = button.dataset.link;
                const tweetText = `Check out the BigQuery release updates from ${releaseDate}! ${releaseLink}`;
                shareOnTwitter(tweetText);
            });
        });

        applyFiltersAndSearch();
    }

    // Parser function to break HTML feed items down
    // into categories and individual tweetable paragraphs/lists
    function parseHtmlContent(htmlContent, entryDate, entryLink) {
        const tempDiv = document.createElement('div');
        tempDiv.innerHTML = htmlContent;
        
        const groups = [];
        let currentGroupElement = null;
        let currentItemsContainer = null;
        let currentCategory = 'other';
        let itemIndex = 0;

        // Traverse children
        Array.from(tempDiv.childNodes).forEach(node => {
            if (node.nodeType === Node.ELEMENT_NODE) {
                const tagName = node.tagName.toUpperCase();
                
                // If it is a category header
                if (tagName === 'H3' || tagName === 'H2' || tagName === 'H4') {
                    const headerText = node.textContent.trim().toLowerCase();
                    
                    if (headerText.includes('feature')) {
                        currentCategory = 'feature';
                    } else if (headerText.includes('deprecated') || headerText.includes('deprecation')) {
                        currentCategory = 'deprecated';
                    } else if (headerText.includes('change') || headerText.includes('update') || headerText.includes('support')) {
                        currentCategory = 'changed';
                    } else {
                        currentCategory = 'other';
                    }

                    // Create new DOM group
                    currentGroupElement = document.createElement('section');
                    currentGroupElement.className = `update-group category-${currentCategory}`;
                    currentGroupElement.dataset.category = currentCategory;
                    
                    const groupHeader = document.createElement('div');
                    groupHeader.className = 'group-header';
                    groupHeader.innerHTML = `<span class="category-badge ${currentCategory}">${currentCategory}</span>`;
                    currentGroupElement.appendChild(groupHeader);

                    currentItemsContainer = document.createElement('div');
                    currentItemsContainer.className = 'update-items-list';
                    currentGroupElement.appendChild(currentItemsContainer);
                    
                    groups.push(currentGroupElement);
                } 
                // Paragraph update or lists
                else if (tagName === 'P' || tagName === 'UL' || tagName === 'OL') {
                    // If no group is active, create a default "other" group
                    if (!currentGroupElement) {
                        currentGroupElement = document.createElement('section');
                        currentGroupElement.className = `update-group category-other`;
                        currentGroupElement.dataset.category = 'other';
                        
                        const groupHeader = document.createElement('div');
                        groupHeader.className = 'group-header';
                        groupHeader.innerHTML = `<span class="category-badge other">Other</span>`;
                        currentGroupElement.appendChild(groupHeader);

                        currentItemsContainer = document.createElement('div');
                        currentItemsContainer.className = 'update-items-list';
                        currentGroupElement.appendChild(currentItemsContainer);
                        
                        groups.push(currentGroupElement);
                    }

                    if (tagName === 'P') {
                        const cleanText = node.textContent.trim();
                        if (cleanText) {
                            const itemWrapper = createUpdateItemDOM(node.innerHTML, cleanText, entryDate, entryLink, currentCategory, itemIndex++);
                            currentItemsContainer.appendChild(itemWrapper);
                        }
                    } else {
                        // For lists, treat each LI as a separate update item
                        Array.from(node.querySelectorAll('li')).forEach(li => {
                            const cleanText = li.textContent.trim();
                            if (cleanText) {
                                const itemWrapper = createUpdateItemDOM(li.innerHTML, cleanText, entryDate, entryLink, currentCategory, itemIndex++);
                                currentItemsContainer.appendChild(itemWrapper);
                            }
                        });
                    }
                }
            }
        });

        return groups;
    }

    // Build the visual DOM tree for individual selectable updates
    function createUpdateItemDOM(innerHtml, plainText, entryDate, entryLink, category, idx) {
        const uniqueId = `item-${entryDate.replace(/\s+/g, '-')}-${category}-${idx}`;
        
        const wrapper = document.createElement('div');
        wrapper.className = 'update-item-wrapper';
        wrapper.id = uniqueId;
        wrapper.dataset.category = category;
        wrapper.dataset.plainText = plainText;
        wrapper.dataset.date = entryDate;
        wrapper.dataset.link = entryLink;
        
        wrapper.innerHTML = `
            <label class="checkbox-container">
                <input type="checkbox" class="update-checkbox" data-id="${uniqueId}">
                <span class="checkmark"></span>
            </label>
            <div class="update-text">${innerHtml}</div>
            <button class="item-tweet-btn" title="Tweet this update">
                <svg viewBox="0 0 24 24" fill="currentColor">
                    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                </svg>
            </button>
        `;

        // Configure anchors to open in a new tab safely
        wrapper.querySelectorAll('.update-text a').forEach(link => {
            link.setAttribute('target', '_blank');
            link.setAttribute('rel', 'noopener noreferrer');
        });

        // Set up events
        const checkbox = wrapper.querySelector('.update-checkbox');
        checkbox.addEventListener('change', (e) => {
            toggleItemSelection(uniqueId, e.target.checked, wrapper);
        });

        wrapper.querySelector('.item-tweet-btn').addEventListener('click', () => {
            const tweetText = formatSingleTweet(plainText, entryDate, entryLink);
            shareOnTwitter(tweetText);
        });

        return wrapper;
    }

    // Toggle items checkbox selection state
    function toggleItemSelection(id, isChecked, domElement) {
        if (isChecked) {
            domElement.classList.add('selected');
            selectedUpdates.set(id, {
                text: domElement.dataset.plainText,
                date: domElement.dataset.date,
                link: domElement.dataset.link
            });
        } else {
            domElement.classList.remove('selected');
            selectedUpdates.delete(id);
        }
        
        updateTweetDrawer();
    }

    // Refresh the status, text, and visibility of the tweet composer drawer
    function updateTweetDrawer() {
        const count = selectedUpdates.size;
        selectedItemsBadge.textContent = count;

        if (count > 0) {
            tweetDrawer.classList.add('active');
            
            // Auto compile tweet draft text
            let draft = '';
            
            if (count === 1) {
                const item = Array.from(selectedUpdates.values())[0];
                draft = formatSingleTweet(item.text, item.date, item.link);
            } else {
                // Multi updates tweet format
                draft = `New Google BigQuery Updates:\n`;
                let itemsAdded = 0;
                
                for (const item of selectedUpdates.values()) {
                    const bullet = `• ${item.text}\n`;
                    // Check if we can fit next item
                    if ((draft + bullet + `Read more: ${item.link}`).length < 240) {
                        draft += bullet;
                        itemsAdded++;
                    } else {
                        break;
                    }
                }
                
                // Get unique links (usually same link for matching day)
                const links = Array.from(new Set(Array.from(selectedUpdates.values()).map(i => i.link)));
                draft += `Read more: ${links[0] || ''}`;
            }

            tweetComposer.value = draft;
            updateCharCounter();
        } else {
            tweetDrawer.classList.remove('active');
        }
    }

    // Formatting formulas for X posts
    function formatSingleTweet(text, date, link) {
        // Max limit is 280, X shortens links automatically to 23 chars. 
        // We cut the text down to fit link + date
        const datePrefix = `BigQuery Release (${date}): `;
        const suffix = ` ${link}`;
        const maxTextLen = 280 - datePrefix.length - 25; // 25 padding for safety and URL
        
        let trimmedText = text;
        if (text.length > maxTextLen) {
            trimmedText = text.substring(0, maxTextLen - 3) + '...';
        }
        
        return `${datePrefix}"${trimmedText}"${suffix}`;
    }

    // Character counter logic
    function updateCharCounter() {
        const len = tweetComposer.value.length;
        charCounter.textContent = `${len} / 280`;

        if (len > 280) {
            charCounter.className = 'char-counter over-limit';
            composerWarning.style.display = 'block';
            tweetSubmitBtn.disabled = true;
        } else if (len > 250) {
            charCounter.className = 'char-counter near-limit';
            composerWarning.style.display = 'none';
            tweetSubmitBtn.disabled = false;
        } else {
            charCounter.className = 'char-counter';
            composerWarning.style.display = 'none';
            tweetSubmitBtn.disabled = false;
        }

        updateXPreview();
    }

    // Dynamic Live Preview updates
    function updateXPreview() {
        const text = tweetComposer.value;
        const previewEl = document.getElementById('x-preview-text');
        if (!previewEl) return;
        
        if (!text.trim()) {
            previewEl.innerHTML = '<span style="color: #71767b; font-style: italic;">Draft post text will preview here...</span>';
            return;
        }

        // Escape HTML
        let escapedText = text
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');

        // Match URLs and convert to links
        const urlRegex = /(https?:\/\/[^\s]+)/g;
        escapedText = escapedText.replace(urlRegex, '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>');

        // Match hashtags (#word) and convert to links
        const hashtagRegex = /(^|\s)(#[a-zA-Z0-9_]+)/g;
        escapedText = escapedText.replace(hashtagRegex, '$1<a href="#">$2</a>');

        // Match handles (@word) and convert to links
        const mentionRegex = /(^|\s)(@[a-zA-Z0-9_]+)/g;
        escapedText = escapedText.replace(mentionRegex, '$1<a href="#">$2</a>');

        previewEl.innerHTML = escapedText;
    }

    // Direct redirection utility to X / Twitter intent composer
    function shareOnTwitter(text) {
        const encodedText = encodeURIComponent(text);
        const url = `https://x.com/intent/tweet?text=${encodedText}`;
        window.open(url, '_blank', 'width=550,height=420,toolbar=0,status=0');
        showToast('Redirected to Twitter/X compose window');
    }

    // Clear all checkbox choices
    function clearAllSelections() {
        const checkboxes = document.querySelectorAll('.update-checkbox');
        checkboxes.forEach(cb => {
            if (cb.checked) {
                cb.checked = false;
                const wrapper = cb.closest('.update-item-wrapper');
                if (wrapper) wrapper.classList.remove('selected');
            }
        });
        selectedUpdates.clear();
        updateTweetDrawer();
        showToast('Selections cleared');
    }

    // Apply active category filters and query search checks
    function applyFiltersAndSearch() {
        let visibleCount = 0;
        const cards = document.querySelectorAll('.release-card');

        cards.forEach(card => {
            let cardHasVisibleItems = false;
            const groups = card.querySelectorAll('.update-group');

            groups.forEach(group => {
                const groupCategory = group.dataset.category;
                let groupHasVisibleItems = false;
                const items = group.querySelectorAll('.update-item-wrapper');

                items.forEach(item => {
                    const itemCategory = item.dataset.category;
                    const itemText = item.dataset.plainText.toLowerCase();
                    
                    const matchesFilter = (currentFilter === 'all' || itemCategory === currentFilter);
                    const matchesSearch = (searchQuery === '' || itemText.includes(searchQuery));

                    if (matchesFilter && matchesSearch) {
                        item.style.display = 'flex';
                        groupHasVisibleItems = true;
                        visibleCount++;
                    } else {
                        item.style.display = 'none';
                    }
                });

                // Set group wrapper display based on elements match
                if (groupHasVisibleItems) {
                    group.style.display = 'block';
                    cardHasVisibleItems = true;
                } else {
                    group.style.display = 'none';
                }
            });

            // Set whole card container display based on matches
            if (cardHasVisibleItems) {
                card.style.display = 'block';
            } else {
                card.style.display = 'none';
            }
        });

        // Set counts badge
        statsCounter.textContent = `${visibleCount} update${visibleCount !== 1 ? 's' : ''} found`;

        // Update states visibility
        if (releaseEntries.length > 0) {
            if (visibleCount === 0) {
                showState('empty');
            } else {
                showState('feed');
            }
        }
    }

    // Reset filters helper
    function resetFilters() {
        searchInput.value = '';
        searchQuery = '';
        clearSearchBtn.style.display = 'none';
        
        tabBtns.forEach(btn => {
            if (btn.dataset.filter === 'all') {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        });
        currentFilter = 'all';
        applyFiltersAndSearch();
        showToast('Filters reset successfully');
    }

    // Handle floating tooltip for text selection
    function handleTextSelection() {
        const selection = window.getSelection();
        const text = selection.toString().trim();

        if (text.length > 2) {
            const range = selection.getRangeAt(0);
            
            // Check if selection is inside a release card content block
            let container = range.commonAncestorContainer;
            if (container.nodeType === Node.TEXT_NODE) {
                container = container.parentNode;
            }
            
            if (container.closest('.card-body')) {
                const rect = range.getBoundingClientRect();
                
                // Position button above selection
                floatingTweetBtn.style.top = `${window.scrollY + rect.top}px`;
                floatingTweetBtn.style.left = `${window.scrollX + rect.left + (rect.width / 2)}px`;
                floatingTweetBtn.style.display = 'inline-flex';
                
                // Trigger transition
                setTimeout(() => {
                    floatingTweetBtn.classList.add('active');
                }, 10);
                return;
            }
        }
        
        hideFloatingBtn();
    }

    function hideFloatingBtn() {
        floatingTweetBtn.classList.remove('active');
        // Give transition time to finish before hidden display toggle
        setTimeout(() => {
            if (!floatingTweetBtn.classList.contains('active')) {
                floatingTweetBtn.style.display = 'none';
            }
        }, 150);
    }

    function handleFloatingBtnClick(e) {
        // Prevent loss of selection
        e.preventDefault();
        
        const selectionText = window.getSelection().toString().trim();
        if (selectionText) {
            const tweetText = `"${selectionText}" #BigQuery`;
            shareOnTwitter(tweetText);
            window.getSelection().empty();
            hideFloatingBtn();
        }
    }

    // State switcher helper
    function showState(state) {
        loadingState.style.display = state === 'loading' ? 'flex' : 'none';
        errorState.style.display = state === 'error' ? 'flex' : 'none';
        emptyState.style.display = state === 'empty' ? 'flex' : 'none';
        feedContainer.style.display = state === 'feed' ? 'flex' : 'none';
    }

    // Toast alert animation
    let toastTimeout;
    function showToast(message) {
        const toast = document.getElementById('toast');
        const toastMessage = document.getElementById('toast-message');
        
        toastMessage.textContent = message;
        toast.style.display = 'flex';
        
        clearTimeout(toastTimeout);
        
        setTimeout(() => {
            toast.classList.add('active');
        }, 10);

        toastTimeout = setTimeout(() => {
            toast.classList.remove('active');
            setTimeout(() => {
                if (!toast.classList.contains('active')) {
                    toast.style.display = 'none';
                }
            }, 300);
        }, 3000);
    }

    // Export to CSV helper
    function exportToCSV() {
        if (releaseEntries.length === 0) {
            showToast('No data to export.');
            return;
        }

        const csvRows = [];
        // Header
        csvRows.push(['Date', 'Category', 'Update Description', 'Link'].map(h => `"${h}"`).join(','));

        // Traverse visible items
        let exportCount = 0;
        releaseEntries.forEach(entry => {
            const tempDiv = document.createElement('div');
            tempDiv.innerHTML = entry.content;
            
            let currentCategory = 'other';
            
            Array.from(tempDiv.childNodes).forEach(node => {
                if (node.nodeType === Node.ELEMENT_NODE) {
                    const tag = node.tagName.toUpperCase();
                    if (tag === 'H3' || tag === 'H2' || tag === 'H4') {
                        const hText = node.textContent.trim().toLowerCase();
                        if (hText.includes('feature')) currentCategory = 'feature';
                        else if (hText.includes('deprecated') || hText.includes('deprecation')) currentCategory = 'deprecated';
                        else if (hText.includes('change') || hText.includes('update') || hText.includes('support')) currentCategory = 'changed';
                        else currentCategory = 'other';
                    } else if (tag === 'P') {
                        const plainText = node.textContent.trim();
                        if (plainText) {
                            const matchesFilter = (currentFilter === 'all' || currentCategory === currentFilter);
                            const matchesSearch = (searchQuery === '' || plainText.toLowerCase().includes(searchQuery));
                            if (matchesFilter && matchesSearch) {
                                const escapedText = plainText.replace(/"/g, '""');
                                csvRows.push(`"${entry.title}","${currentCategory.toUpperCase()}","${escapedText}","${entry.link}"`);
                                exportCount++;
                            }
                        }
                    } else if (tag === 'UL' || tag === 'OL') {
                        Array.from(node.querySelectorAll('li')).forEach(li => {
                            const plainText = li.textContent.trim();
                            if (plainText) {
                                const matchesFilter = (currentFilter === 'all' || currentCategory === currentFilter);
                                const matchesSearch = (searchQuery === '' || plainText.toLowerCase().includes(searchQuery));
                                if (matchesFilter && matchesSearch) {
                                    const escapedText = plainText.replace(/"/g, '""');
                                    csvRows.push(`"${entry.title}","${currentCategory.toUpperCase()}","${escapedText}","${entry.link}"`);
                                    exportCount++;
                                }
                            }
                        });
                    }
                }
            });
        });

        if (exportCount === 0) {
            showToast('No filtered updates match the export criteria.');
            return;
        }

        const csvContent = "\uFEFF" + csvRows.join('\n'); // Add BOM for Excel support
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        
        const filterStr = currentFilter !== 'all' ? `-${currentFilter}` : '';
        const searchStr = searchQuery ? `-search-${searchQuery.substring(0, 10).replace(/[^a-zA-Z0-9]/g, '_')}` : '';
        
        link.setAttribute("href", url);
        link.setAttribute("download", `bigquery-releases${filterStr}${searchStr}.csv`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        showToast(`Exported ${exportCount} updates to CSV successfully`);
    }
});
