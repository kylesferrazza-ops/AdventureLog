from rest_framework.test import APITestCase

from adventures.models import Location
from users.models import CustomUser


class LocationTagFilterTests(APITestCase):
    """The location list filters by tag, and map pins carry tags so the map can filter."""

    def setUp(self):
        self.user = CustomUser.objects.create_user(
            username='explorer', email='explorer@example.com', password='testpassword'
        )
        self.client.force_authenticate(self.user)
        Location.objects.create(user=self.user, name='Ramen shop', tags=['food', 'tokyo'])
        Location.objects.create(user=self.user, name='Sushi bar', tags=['food'])
        Location.objects.create(user=self.user, name='Temple', tags=['kyoto'])
        Location.objects.create(user=self.user, name='Untagged', tags=None)
        other = CustomUser.objects.create_user(
            username='other', email='other@example.com', password='testpassword'
        )
        Location.objects.create(user=other, name='Their food place', tags=['food'])

    def names(self, **params):
        response = self.client.get('/api/locations/', params)
        self.assertEqual(response.status_code, 200, response.content)
        return {row['name'] for row in response.json()['results']}

    def test_one_tag(self):
        self.assertEqual(self.names(tags='food'), {'Ramen shop', 'Sushi bar'})

    def test_any_of_several_tags(self):
        self.assertEqual(self.names(tags='tokyo, kyoto'), {'Ramen shop', 'Temple'})

    def test_no_tags_lists_every_place(self):
        self.assertEqual(len(self.names()), 4)

    def test_counts_follow_the_filter(self):
        response = self.client.get('/api/locations/', {'tags': 'food'})
        self.assertEqual(response.json()['count'], 2)

    def test_pins_include_tags(self):
        response = self.client.get('/api/locations/pins/')
        self.assertEqual(response.status_code, 200, response.content)
        tags = {pin['name']: pin['tags'] for pin in response.json()}
        self.assertEqual(tags['Ramen shop'], ['food', 'tokyo'])
        self.assertIsNone(tags['Untagged'])
