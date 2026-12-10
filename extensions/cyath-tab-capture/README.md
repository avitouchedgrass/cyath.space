# Cyath Live Tab

Use desktop Chrome 116 or later. [Download the Cyath repository](https://github.com/avitouchedgrass/cyath.space/archive/refs/heads/main.zip), extract it and open `chrome://extensions`. Enable Developer mode and choose **Load unpacked**. Select the `extensions/cyath-tab-capture` folder inside the extracted repository.

1. Open your review at cyath.space in that Chrome window. Select **Share live tab**, then **Connect extension**.
2. Open the review’s source website in another tab in the same Chrome window. Click **Cyath Live Tab** under Chrome’s Extensions menu on the source tab.
3. Return to Cyath. The review displays the source tab live. Navigate or scroll in the source tab. In Cyath’s Comment mode, click an element in the live view and save a note.
4. Select **Back to website preview** to stop sharing. Closing or navigating the source tab also ends the session.

The tab video stays in Chrome and is never sent to Cyath’s servers. The extension reads element selectors and coordinates only for the source tab you select. Saving a note uses Cyath’s existing review access rules and stores the same DOM anchor as a standard webpage pin. Other reviewers can open their own live tab session to see saved pins. Chrome requires you to connect again after reloading the review.
